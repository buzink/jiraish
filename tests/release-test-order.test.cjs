const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(`${__dirname}/../public/app.js`, 'utf8');
const context = vm.createContext({});
vm.runInContext(
  source.slice(source.indexOf('const LATEST_SAFE_TARGETS ='), source.indexOf('// End of release test-order helpers.')),
  context
);
vm.runInContext('function latestCommitEnvironments(entry, commit) { return commit.environments || []; }', context);

const plain = value => JSON.parse(JSON.stringify(value));

const item = (id, state = 'Test on dev', extra = {}) => ({
  id,
  title: `Story ${id}`,
  state,
  iterationPath: 'Project\\Sprint 136',
  iterationName: 'Sprint 136',
  ...extra
});

const commit = (sha, workItems = [], message = 'Update story', extra = {}) => ({
  sha,
  workItems,
  message,
  date: '2026-12-10T10:00:00Z',
  ...extra
});

test('orders single-commit stories from oldest blocker to newest for fastest release', () => {
  const entry = {
    repository: 'org/repo',
    commits: [
      commit('c3', [item(30, 'Test on dev')], 'Third', { date: '2026-12-10T12:00:00Z' }),
      commit('c2', [item(20, 'Test on dev')], 'Second', { date: '2026-12-10T11:00:00Z' }),
      commit('c1', [item(10, 'Test on dev')], 'First', { date: '2026-12-10T10:00:00Z' }),
      commit('c0', [item(5, 'Closed')], 'Safe')
    ]
  };
  const result = context.releaseTestOrderStories([entry], 'acceptance');
  assert.deepEqual(plain(result.stories.map(story => story.id)), [10, 20, 30]);
  assert.deepEqual(plain(result.stories.map(story => story.releaseCommit.sha)), ['c1', 'c2', 'c3']);
});

test('groups stories interleaved between multiple commits of the same story', () => {
  // Story 10 spans c1..c3 with Story 20 in between, while Story 5 sits below alone.
  // Story 5 unlocks c0 immediately; Story 10 + 20 must be tested together to unlock c3; Story 30 is last.
  const entry = {
    repository: 'org/repo',
    commits: [
      commit('c4', [item(30, 'Test on dev')]),
      commit('c3', [item(10, 'Test on dev')]),
      commit('c2', [item(20, 'Test on dev')]),
      commit('c1', [item(10, 'Test on dev')]),
      commit('c0', [item(5, 'Test on dev')]),
      commit('base', [item(1, 'Closed')])
    ]
  };
  const result = context.releaseTestOrderStories([entry], 'acceptance');
  assert.deepEqual(plain(result.stories.map(story => story.id)), [5, 10, 20, 30]);
  assert.equal(result.stories[0].wave, 1);
  assert.equal(result.stories[0].releaseCommit.sha, 'c0');
  assert.equal(result.stories[1].wave, 2);
  assert.equal(result.stories[2].wave, 2);
  assert.equal(result.stories[1].storyCommitCount, 2);
  assert.deepEqual(plain(result.stories[1].groupedWithIds), [20]);
  assert.deepEqual(plain(result.stories[2].groupedWithIds), [10]);
  assert.equal(result.stories[1].releaseCommit.sha, 'c3');
  assert.equal(result.stories[1].commitCount, 3);
  assert.equal(result.stories[3].wave, 3);
  assert.equal(result.stories[3].releaseCommit.sha, 'c4');
});

test('unblocks an already-tested story split across an untested story', () => {
  const entry = {
    repository: 'org/repo',
    commits: [
      commit('c4', [item(30, 'Test on dev')]),
      commit('c3', [item(10, 'Ready for release to accept')]),
      commit('c2', [item(20, 'Test on dev')]),
      commit('c1', [item(10, 'Ready for release to accept')]),
      commit('base', [item(1, 'Closed')])
    ]
  };
  const result = context.releaseTestOrderStories([entry], 'acceptance');
  assert.deepEqual(plain(result.stories.map(story => story.id)), [20, 30]);
  assert.equal(result.stories[0].releaseCommit.sha, 'c3');
  assert.equal(result.stories[0].commitCount, 3);
});

test('distinguishes ACC and PRD release targets accurately', () => {
  const entry = {
    repository: 'org/repo',
    commits: [
      commit('c3', [item(30, 'Test on dev')], 'Dev story'),
      commit('c2', [item(20, 'Test on acc')], 'Acc story 2', { environments: ['Acceptance'] }),
      commit('c1', [item(10, 'Test on acc')], 'Acc story 1', { environments: ['Acceptance'] }),
      commit('base', [item(1, 'Closed')], 'Prod', { environments: ['Production', 'Acceptance'] })
    ]
  };
  const acc = context.releaseTestOrderStories([entry], 'acceptance');
  assert.deepEqual(plain(acc.stories.map(story => story.id)), [30]);
  const prd = context.releaseTestOrderStories([entry], 'production');
  assert.deepEqual(plain(prd.stories.map(story => story.id)), [10, 20, 30]);
});

test('respects reverts so reverted history does not entangle newer work', () => {
  const entry = {
    repository: 'org/repo',
    commits: [
      commit('new-a', [item(10, 'Test on dev')], 'Redo story 10'),
      commit('rev-a', [item(10, 'Test on dev')], 'Revert "Story 10"'),
      commit('mid-b', [item(20, 'Test on dev')], 'Story 20'),
      commit('old-a', [item(10, 'Test on dev')], 'Old story 10')
    ]
  };
  const result = context.releaseTestOrderStories([entry], 'acceptance');
  assert.deepEqual(plain(result.stories.map(story => story.id)), [20, 10]);
  assert.equal(result.stories[0].releaseCommit.sha, 'rev-a');
  assert.equal(result.stories[0].commitCount, 2);
  assert.equal(result.stories[1].releaseCommit.sha, 'new-a');
});

test('stops above an unlinked blocking commit and reports the blocker', () => {
  const entry = {
    repository: 'org/repo',
    commits: [
      commit('c3', [item(30, 'Test on dev')]),
      commit('unlinked', [], 'Chore without story'),
      commit('c1', [item(10, 'Test on dev')])
    ]
  };
  const result = context.releaseTestOrderStories([entry], 'acceptance');
  assert.deepEqual(plain(result.stories.map(story => story.id)), [10]);
  assert.equal(result.blockedRepositories.length, 1);
  assert.equal(result.blockedRepositories[0].commit.sha, 'unlinked');
});

test('absorbs AB#0000 commits sitting right above a milestone into that release', () => {
  const entry = {
    repository: 'org/repo',
    commits: [
      commit('c3', [item(20, 'Test on dev')]),
      commit('bump', [], 'AB#0000 version bump', { noStoryMarker: true }),
      commit('c1', [item(10, 'Test on dev')])
    ]
  };
  const result = context.releaseTestOrderStories([entry], 'acceptance');
  assert.deepEqual(plain(result.stories.map(story => story.id)), [10, 20]);
  assert.equal(result.stories[0].releaseCommit.sha, 'bump');
  assert.equal(result.stories[0].commitCount, 2);
});

test('across multiple repositories prioritizes whichever milestone needs fewer stories', () => {
  const repoA = {
    repository: 'org/repo-a',
    commits: [
      commit('a3', [item(100, 'Test on dev')]),
      commit('a2', [item(101, 'Test on dev')]),
      commit('a1', [item(100, 'Test on dev')])
    ]
  };
  const repoB = {
    repository: 'org/repo-b',
    commits: [
      commit('b1', [item(200, 'Test on dev')])
    ]
  };
  const result = context.releaseTestOrderStories([repoA, repoB], 'acceptance');
  // repo-b unlocks with 1 story (#200); repo-a needs 2 stories (#100 and #101) together.
  assert.deepEqual(plain(result.stories.map(story => story.id)), [200, 100, 101]);
});

test('reorders stories within each sprint without disturbing other sprints or non-blocking order', () => {
  const sprint135 = { id: 's135', name: 'Sprint 135', path: 'Project\\Sprint 135' };
  const sprint136 = { id: 's136', name: 'Sprint 136', path: 'Project\\Sprint 136' };
  const orderedStories = [
    { id: 22, item: item(22, 'Test on dev', { iterationPath: sprint136.path }), storyCommitCount: 1, groupedWithIds: [] },
    { id: 12, item: item(12, 'Test on dev', { iterationPath: sprint135.path }), storyCommitCount: 2, groupedWithIds: [] },
    { id: 20, item: item(20, 'Test on dev', { iterationPath: sprint136.path }), storyCommitCount: 1, groupedWithIds: [] },
    { id: 99, item: item(99, 'Test on dev', { iterationPath: 'Project' }), storyCommitCount: 1, groupedWithIds: [] },
    { id: 88, item: item(88, 'Test on dev', { iterationPath: sprint136.path }), storyCommitCount: 1, groupedWithIds: [] }
  ];
  const backlogIds = [10, 11, 12, 20, 21, 22, 30];
  const sprintGroups = [
    { iteration: sprint135, storyIds: [10, 11, 12] },
    { iteration: sprint136, storyIds: [20, 21, 22, 88] }
  ];

  const plan = context.buildSprintReleaseTestOrderPlan(orderedStories, backlogIds, sprintGroups);
  assert.equal(plan.hasChanges, true);
  assert.deepEqual(plain(plan.skippedNoSprint.map(entry => entry.id)), [99]);
  assert.deepEqual(plain(plan.skippedNotInBacklog.map(entry => entry.id)), [88]);
  assert.equal(plan.sprints.length, 2);

  // Sprint 135: [12, 10, 11] anchored before 10 with previousId 0
  assert.equal(plan.sprints[0].changed, true);
  assert.deepEqual(plain(plan.sprints[0].desiredIds), [12, 10, 11]);
  assert.deepEqual(plain(plan.sprints[0].patch), { ids: [12], previousId: 0, nextId: 10 });

  // Sprint 136: [22, 20, 21] anchored before 21 with previousId 11 (after Sprint 135 patch)
  assert.equal(plan.sprints[1].changed, true);
  assert.deepEqual(plain(plan.sprints[1].desiredIds), [22, 20, 21]);
  assert.deepEqual(plain(plan.sprints[1].patch), { ids: [22, 20], previousId: 11, nextId: 21 });

  assert.deepEqual(plain(plan.finalBacklogIds), [12, 10, 11, 22, 20, 21, 30]);
});

test('detects when a sprint is already in optimal test order and produces no patch', () => {
  const sprint136 = { id: 's136', name: 'Sprint 136', path: 'Project\\Sprint 136' };
  const orderedStories = [
    { id: 20, item: item(20, 'Test on dev', { iterationPath: sprint136.path }), storyCommitCount: 1, groupedWithIds: [] },
    { id: 21, item: item(21, 'Test on dev', { iterationPath: sprint136.path }), storyCommitCount: 1, groupedWithIds: [] }
  ];
  const plan = context.buildSprintReleaseTestOrderPlan(
    orderedStories,
    [10, 20, 21, 22, 30],
    [{ iteration: sprint136, storyIds: [20, 21, 22] }]
  );
  assert.equal(plan.hasChanges, false);
  assert.equal(plan.sprints[0].changed, false);
  assert.equal(plan.sprints[0].patch, null);
});

test('handles a sprint where every story in the sprint is reordered', () => {
  const sprint136 = { id: 's136', name: 'Sprint 136', path: 'Project\\Sprint 136' };
  const orderedStories = [
    { id: 21, item: item(21, 'Test on dev', { iterationPath: sprint136.path }), storyCommitCount: 1, groupedWithIds: [] },
    { id: 20, item: item(20, 'Test on dev', { iterationPath: sprint136.path }), storyCommitCount: 1, groupedWithIds: [] }
  ];
  const plan = context.buildSprintReleaseTestOrderPlan(
    orderedStories,
    [10, 20, 21, 30],
    [{ iteration: sprint136, storyIds: [20, 21] }]
  );
  assert.equal(plan.hasChanges, true);
  assert.deepEqual(plain(plan.sprints[0].patch), { ids: [21, 20], previousId: 10, nextId: 30 });
  assert.deepEqual(plain(plan.finalBacklogIds), [10, 21, 20, 30]);
});
