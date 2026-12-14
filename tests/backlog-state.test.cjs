const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(`${__dirname}/../public/app.js`, 'utf8');

function fixture(options = {}) {
  const storyStates = options.storyStates || [
    { name: 'New', color: 'b2b2b2' },
    { name: 'Active', color: '007acc' },
    { name: 'Ready for release to accept', color: '339933' },
    { name: 'Resolved', color: 'ff9d00' },
    { name: 'Closed', color: '339933' }
  ];
  const bugStates = options.bugStates || [
    { name: 'New', color: 'b2b2b2' },
    { name: 'Active', color: '007acc' },
    { name: 'Resolved', color: 'ff9d00' },
    { name: 'Closed', color: '339933' }
  ];
  const backlogItems = [
    { id: 101, title: 'Story A', type: 'User Story', state: 'New', iterationPath: 'P\\Sprint 1', parentId: null },
    { id: 102, title: 'Bug B', type: 'Bug', state: 'Active', iterationPath: 'P\\Sprint 1', parentId: null },
    { id: 103, title: 'Story C', type: 'User Story', state: 'New', iterationPath: 'P\\Sprint 1', parentId: null }
  ];
  const stories = backlogItems.map(item => ({ ...item }));
  const requests = [];
  const notices = [];
  let renderCount = 0;
  let pruneCount = 0;
  let smartMappingCount = 0;

  const context = vm.createContext({
    console: { ...console, error: () => {} },
    els: { backlogMeta: { textContent: '' } },
    state: {
      backlogItems,
      stories,
      backlogEpics: [],
      backlogFeatures: [],
      backlogSelectedIds: new Set(options.selectedIds || []),
      backlogUpdating: false,
      backlogDeleting: false,
      workItemTypeStatesCache: new Map(),
      knownStates: new Set(['New', 'Active']),
      mapping: { New: 'todo', Active: 'inprogress' },
      detailsCache: new Map([[101, {}], [102, {}], [103, {}]]),
      historyCache: new Map([[101, []]]),
      historyErrors: new Map(),
      iterationStoriesCache: new Map([['s1', []]]),
      roadmapData: { ok: true },
      roadmapCacheKey: 'key',
      roadmapPortfolioTeamId: 'team'
    },
    workItemKey: id => `#${id}`,
    backlogFeatureLabel: feature => feature.title,
    normalizeWorkItem: raw => ({
      id: raw.id,
      title: raw.fields['System.Title'],
      state: raw.fields['System.State'],
      type: raw.fields['System.WorkItemType'],
      assignee: '',
      assigneeUniqueName: '',
      assigneeId: '',
      iterationPath: raw.fields['System.IterationPath'] || '',
      iterationName: '',
      points: null,
      pointsField: '',
      priority: null,
      area: '',
      tags: [],
      parentId: null,
      changedDate: ''
    }),
    addSmartMappings: () => { smartMappingCount++; },
    pruneFilters: () => { pruneCount++; },
    renderBacklog: () => { renderCount++; },
    showNotice: (message, tone) => notices.push({ message, tone }),
    azure: async (url, init = {}) => {
      requests.push({ url, method: init.method || 'GET', body: init.body ? JSON.parse(init.body) : null });
      if (url.includes('/workitemtypes/User%20Story/states')) return { value: storyStates };
      if (url.includes('/workitemtypes/Bug/states')) return { value: bugStates };
      if (init.method === 'PATCH') {
        const match = url.match(/\/workitems\/(\d+)/);
        const id = Number(match[1]);
        if (options.failIds && options.failIds[id]) throw options.failIds[id];
        const nextState = JSON.parse(init.body)[0].value;
        const existing = backlogItems.find(item => item.id === id);
        return {
          id,
          fields: {
            'System.Title': existing.title,
            'System.WorkItemType': existing.type,
            'System.State': nextState,
            'System.IterationPath': existing.iterationPath
          }
        };
      }
      throw new Error(`Unexpected request: ${url}`);
    }
  });

  const load = (start, end) => vm.runInContext(source.slice(source.indexOf(start), source.indexOf(end)), context);
  load('function syncBacklogWorkItem(', 'function workItemNeedsSprintSplit(');
  load('function sameWorkItemState(', 'async function updateBacklogItemField(');
  load('function backlogActionTargets(', 'async function deleteBacklogItems(');
  load('async function workItemTypeStates(', 'async function openBoardStateDialog(');

  return {
    context,
    requests,
    notices,
    counts: () => ({ renderCount, pruneCount, smartMappingCount })
  };
}

test('single item state choices include all states for its type and mark the current state selected', async () => {
  const { context } = fixture();
  const choices = await context.backlogStateChoices([context.state.backlogItems[0]]);
  assert.deepEqual(Array.from(choices, choice => choice.label), [
    'New', 'Active', 'Ready for release to accept', 'Resolved', 'Closed'
  ]);
  assert.equal(choices[0].selected, true);
  assert.equal(choices[1].selected, false);
  assert.equal(choices[1].dotColor, '#007acc');
});

test('mixed-type bulk selection offers only states shared by every selected work item type', async () => {
  const { context } = fixture({ selectedIds: [101, 102] });
  const targets = context.backlogActionTargets(context.state.backlogItems[0]);
  const choices = await context.backlogStateChoices(targets);
  assert.deepEqual(Array.from(choices, choice => choice.label), ['New', 'Active', 'Resolved', 'Closed']);
  assert.equal(choices.some(choice => choice.selected), false);
});

test('bulk selection marks a state selected only when every selected item has that state', async () => {
  const { context } = fixture({ selectedIds: [101, 103] });
  const targets = context.backlogActionTargets(context.state.backlogItems[0]);
  const choices = await context.backlogStateChoices(targets);
  assert.equal(choices.find(choice => choice.label === 'New').selected, true);
  assert.equal(choices.find(choice => choice.label === 'Active').selected, false);
});

test('bulk state change skips items already in the target state and syncs all updated items', async () => {
  const { context, requests, notices, counts } = fixture({ selectedIds: [101, 102, 103] });
  await context.updateBacklogItemState(context.state.backlogItems[0], 'Active');
  const patches = requests.filter(req => req.method === 'PATCH');
  assert.deepEqual(patches.map(req => req.url), [
    '/_apis/wit/workitems/101?api-version=7.1',
    '/_apis/wit/workitems/103?api-version=7.1'
  ]);
  assert.deepEqual(patches[0].body, [{ op: 'add', path: '/fields/System.State', value: 'Active' }]);
  assert.equal(context.state.backlogItems[0].state, 'Active');
  assert.equal(context.state.backlogItems[2].state, 'Active');
  assert.equal(context.state.stories[0].state, 'Active');
  assert.equal(context.state.backlogUpdating, false);
  assert.equal(counts().pruneCount, 1);
  assert.deepEqual(notices, [{ message: '2 work items changed to Active.', tone: 'info' }]);
});

test('context menu on an unselected row only updates that row even when other rows are selected', async () => {
  const { context, requests, notices } = fixture({ selectedIds: [101, 103] });
  await context.updateBacklogItemState(context.state.backlogItems[1], 'Closed');
  const patches = requests.filter(req => req.method === 'PATCH');
  assert.deepEqual(patches.map(req => req.url), ['/_apis/wit/workitems/102?api-version=7.1']);
  assert.equal(context.state.backlogItems[1].state, 'Closed');
  assert.equal(context.state.backlogItems[0].state, 'New');
  assert.equal(context.state.knownStates.has('Closed'), true);
  assert.deepEqual(notices, [{ message: '#102 state changed to Closed.', tone: 'info' }]);
});

test('partial bulk failure keeps successful state updates and reports both updated and failed counts', async () => {
  const err = new Error('Transition not allowed.');
  const { context, notices } = fixture({
    selectedIds: [101, 102],
    failIds: { 102: err }
  });
  await context.updateBacklogItemState(context.state.backlogItems[0], 'Resolved');
  assert.equal(context.state.backlogItems[0].state, 'Resolved');
  assert.equal(context.state.backlogItems[1].state, 'Active');
  assert.deepEqual(notices, [{
    message: '1 updated. State could not be changed for 1 work item. Transition not allowed.',
    tone: 'error'
  }]);
});
