const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(`${__dirname}/../public/app.js`, 'utf8');
const context = vm.createContext({});
vm.runInContext(source.slice(source.indexOf('const LATEST_SAFE_TARGETS ='), source.indexOf('// Whether the latest safe commit')), context);
vm.runInContext('function latestCommitEnvironments(entry, commit) { return commit.environments || []; }', context);
const item = (id, state = 'Active') => ({ id, state });
const commit = (sha, workItems = [], message = 'Update story', extra = {}) => ({ sha, workItems, message, ...extra });
const safe = (commits, target = 'production') => context.latestSafeCommitSha({ commits }, target);

test('a revert covers all older commits of its story across unrelated rows', () => {
  const commits = [commit('revert', [item(1)], 'Revert "Story"'), commit('other', [item(2, 'Closed')]), commit('old', [item(1)])];
  assert.equal(safe(commits), 'revert');
  const reversions = context.latestCommitReversions({ commits });
  assert.equal(reversions.get('old').workItemIds.has(1), true);
  assert.equal(reversions.get('other').workItemIds.size, 0);
});
test('new work above a revert stays unsafe without invalidating the reverted history', () => {
  const commits = [commit('new', [item(1)]), commit('revert', [item(1)], 'REVERT: story'), commit('old', [item(1)])];
  assert.equal(safe(commits), 'revert');
  assert.equal(context.latestCommitReversions({ commits }).get('new').workItemIds.size, 0);
});
test('a revert needs no work item to be safe on either target', () => {
  for (const target of ['acceptance', 'production']) assert.equal(safe([commit('r', [], 'revert change')], target), 'r');
});
test('only the leading word revert triggers the rule', () => {
  for (const message of ['Fix revert handling', 'Reverted story', 'Reverting story']) assert.equal(safe([commit('x', [item(1)], message)]), '');
});
test('an unrelated unfinished story still blocks', () => {
  assert.equal(safe([commit('r', [item(1)], 'Revert story'), commit('block', [item(2)]), commit('old', [item(1)])]), 'old');
});
test('mixed-story commits still require the other stories to be ready', () => {
  assert.equal(safe([commit('r', [item(1)], 'Revert story'), commit('mixed', [item(1), item(2)])]), '');
  assert.equal(safe([commit('r', [item(1)], 'Revert story'), commit('mixed', [item(1), item(2, 'Closed')])]), 'r');
});
test('a reverted row above a blocker does not split later work for the same story', () => {
  assert.equal(safe([commit('r', [item(1, 'Closed')], 'Revert story'), commit('block', [item(2)]), commit('old', [item(1, 'Closed')])]), 'old');
});
test('ordinary story commits still move together', () => {
  assert.equal(safe([commit('new', [item(1, 'Closed')]), commit('block', [item(2)]), commit('old', [item(1, 'Closed')])]), '');
});
test('existing target, no-story marker and label exceptions remain intact', () => {
  assert.equal(safe([commit('deployed', [item(1)], 'Update', { environments: ['Production'] })]), 'deployed');
  assert.equal(safe([commit('bump', [], 'AB#0000', { noStoryMarker: true })]), 'bump');
  assert.equal(safe([commit('label', [], 'Update', { safeToDeploy: true })], 'acceptance'), 'label');
  assert.equal(safe([commit('label', [], 'Update', { safeToDeploy: true })]), '');
});
test('new tested work above a revert follows the normal target-specific rules', () => {
  const commits = [commit('new', [item(1, 'Test on acc')]), commit('r', [item(1, 'Test on acc')], 'Revert story'), commit('old', [item(1, 'Test on acc')])];
  assert.equal(safe(commits, 'acceptance'), 'new');
  assert.equal(safe(commits), 'r');
});
test('older pages inherit the revert and repository histories stay separate', () => {
  const entry = { commits: [commit('r', [item(1)], 'Revert story')] };
  entry.commits.push(commit('old', [item(1)]));
  assert.equal(safe(entry.commits), 'r');
  assert.equal(safe([commit('other-repo', [item(1)])]), '');
});
test('an empty list has no safe commit', () => assert.equal(safe([]), ''));
