const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(`${__dirname}/../public/app.js`, 'utf8');

function fixture() {
  const iteration = { id: 'sprint-1', name: 'Sprint 1', path: 'Project\\Sprint 1' };
  const workItem = (id, type, path = iteration.path, parent = null) => ({
    id,
    fields: {
      'System.Title': `Item ${id}`, 'System.WorkItemType': type,
      'System.State': 'Active', 'System.IterationPath': path, 'System.Parent': parent
    }
  });
  const items = [
    workItem(1, 'User Story'), workItem(2, 'Bug'),
    workItem(3, 'Task', iteration.path, 4),
    workItem(4, 'User Story', 'Project\\Sprint 2'),
    workItem(5, 'Bug', 'Project'), workItem(6, 'Task', iteration.path, 5),
    workItem(7, 'Feature'), workItem(8, 'Epic'), workItem(9, 'Issue'),
    workItem(10, 'Product Backlog Item'), workItem(11, 'Requirement'),
    workItem(12, 'User Story', 'project\\sprint 1'),
    workItem(13, 'Bug', ''), workItem(14, 'Bug', `${iteration.path}\\Child`)
  ];
  const parentLoads = [];
  const requestedUrls = [];
  let requests = 0;
  const context = vm.createContext({
    state: { iterationStoriesCache: new Map(), currentView: 'board', mapping: {}, filters: { tag: new Set() } },
    azure: async url => {
      requests++;
      requestedUrls.push(url);
      return url.includes('/iterations/')
        ? { workItemRelations: items.map(item => ({ target: { id: item.id } })) }
        : { value: items };
    },
    loadParentDetails: async stories => parentLoads.push(Array.from(stories, item => item.id))
  });
  const load = (start, end) => vm.runInContext(source.slice(source.indexOf(start), source.indexOf(end)), context);
  load('const SPRINT_ITEM_TYPES =', 'const DEFAULT_MAPPING =');
  load('async function fetchIterationStories(', 'function applyBoardStories(');
  load('function normalizeWorkItem(', 'async function fetchWorkItems(');
  load('function getFilterOptions(', 'function renderFilters(');
  load('function pruneFilters(', 'function renderCurrentView(');
  return { context, iteration, parentLoads, items, requestedUrls, requests: () => requests };
}

test('sprint membership uses the story or bug own iteration, even when its task is in the sprint', async () => {
  const { context, iteration, parentLoads, requests } = fixture();
  const stories = await context.fetchIterationStories({ name: 'Team' }, iteration);
  assert.deepEqual(Array.from(stories, item => item.id), [1, 2, 10, 11, 12]);
  assert.deepEqual(parentLoads, [[1, 2, 10, 11, 12]]);
  assert.ok(stories.every(item => item.iterationId === iteration.id));
  assert.strictEqual(await context.fetchIterationStories({ name: 'Team' }, iteration), stories);
  assert.equal(requests(), 2);
});

test('type choices and stale task selections follow the filtered sprint items', async () => {
  const { context, iteration } = fixture();
  const stories = await context.fetchIterationStories({ name: 'Team' }, iteration);
  const definition = { key: 'type', value: item => item.type };
  context.FILTER_DEFINITIONS = [definition];
  context.state.filters.type = new Set(['Task', 'Bug']);
  assert.deepEqual(Array.from(context.getFilterOptions(definition, stories)), ['Bug', 'Product Backlog Item', 'Requirement', 'User Story']);
  context.pruneFilters(stories);
  assert.deepEqual([...context.state.filters.type], ['Bug']);
});

test('an iteration without a path cannot adopt unassigned stories or bugs', async () => {
  const { context, iteration } = fixture();
  delete iteration.path;
  assert.equal((await context.fetchIterationStories({ name: 'Team' }, iteration)).length, 0);
});

test('sprint stories sort by StackRank or BacklogPriority ascending with unranked items last', async () => {
  const { context, iteration, items, requestedUrls } = fixture();
  const byId = new Map(items.map(item => [item.id, item]));
  byId.get(1).fields['Microsoft.VSTS.Common.StackRank'] = 300;
  byId.get(2).fields['Microsoft.VSTS.Common.StackRank'] = 100;
  byId.get(10).fields['Microsoft.VSTS.Common.BacklogPriority'] = 0;
  byId.get(11).fields['Microsoft.VSTS.Common.StackRank'] = 200;
  // Item 12 intentionally has no StackRank or BacklogPriority -> goes last.

  const stories = await context.fetchIterationStories({ name: 'Team' }, iteration);
  assert.deepEqual(Array.from(stories, item => item.id), [10, 2, 11, 1, 12]);
  const workItemUrl = requestedUrls.find(url => url.includes('/_apis/wit/workitems'));
  assert.ok(decodeURIComponent(workItemUrl).includes('Microsoft.VSTS.Common.StackRank'));
  assert.ok(decodeURIComponent(workItemUrl).includes('Microsoft.VSTS.Common.BacklogPriority'));
});
