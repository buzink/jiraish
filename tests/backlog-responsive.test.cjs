const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const appSource = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
const cssSource = fs.readFileSync(path.join(__dirname, '..', 'public', 'styles.css'), 'utf8');

function makeControl() {
  const attrs = new Map();
  const chevron = { textContent: '' };
  return {
    attrs,
    chevron,
    setAttribute(name, value) { attrs.set(name, String(value)); },
    getAttribute(name) { return attrs.get(name) ?? null; },
    querySelector(selector) { return selector === '.mobile-disclosure-chevron' ? chevron : null; },
    classList: { toggle() {} }
  };
}

function disclosureFixture({ mobile = false, backlogCollapsed = false } = {}) {
  const els = {
    mainMenuButton: makeControl(),
    mainNavigation: { classList: { toggle() {} } },
    filterPanelToggle: makeControl(),
    filterPanelBody: { hidden: false },
    forYouCustomFiltersToggle: makeControl(),
    forYouCustomFiltersBody: { hidden: false },
    githubPrFiltersToggle: makeControl(),
    githubPrFiltersBody: { hidden: false },
    backlogHierarchyToggle: makeControl(),
    backlogSidebar: { hidden: false },
    wikiNavigationToggle: makeControl(),
    wikiSidebar: { hidden: false },
    forYouCustomTags: { open: true },
    githubPrRepositories: { open: true },
    githubPrAuthors: { open: true }
  };
  let renderCount = 0;
  const context = vm.createContext({
    els,
    state: { filters: { feature: new Set() } },
    matchMedia(query) {
      if (query.includes('560px')) return { matches: mobile };
      if (query.includes('1372px')) return { matches: backlogCollapsed };
      return { matches: false };
    },
    backlogFeatureLabel: feature => feature.title,
    renderBacklog: () => { renderCount++; }
  });
  const load = (start, end) => {
    const from = appSource.indexOf(start);
    const to = appSource.indexOf(end, from);
    assert.notEqual(from, -1, `Missing start marker: ${start}`);
    assert.notEqual(to, -1, `Missing end marker: ${end}`);
    vm.runInContext(appSource.slice(from, to), context);
  };
  load('const mobileLayoutQuery =', 'function readJson(');
  load('function selectBacklogFeature(', 'function createBacklogCardMenu(');
  return { context, els, renderCount: () => renderCount };
}

test('backlog collapse breakpoint matches in CSS and JS and exceeds the side-by-side minimum width', () => {
  const jsMatch = appSource.match(/const backlogCollapseQuery = matchMedia\("\(max-width: (\d+)px\)"\);/);
  assert.ok(jsMatch, 'backlogCollapseQuery should define a max-width breakpoint');
  const breakpoint = Number(jsMatch[1]);

  assert.match(cssSource, new RegExp(`@media \\(max-width: ${breakpoint}px\\)`), 'styles.css must match backlogCollapseQuery breakpoint');

  const tableMinWidth = Number(cssSource.match(/\.backlog-table\s*\{[^}]*min-width:\s*(\d+)px/)[1]);
  const sidebarWidth = Number(cssSource.match(/\.backlog-layout\s*\{[^}]*grid-template-columns:\s*(\d+)px/)[1]);
  const layoutGap = Number(cssSource.match(/\.backlog-layout\s*\{[^}]*gap:\s*(\d+)px/)[1]);
  const mainHorizontalPadding = Number(cssSource.match(/body > main\s*\{[^}]*padding:\s*\d+px\s+(\d+)px/)[1]) * 2;
  const sideBySideMin = mainHorizontalPadding + sidebarWidth + layoutGap + tableMinWidth + 2;

  assert.ok(breakpoint >= sideBySideMin, `Collapse breakpoint (${breakpoint}px) must be >= side-by-side minimum (${sideBySideMin}px)`);
});

test('applyBacklogSidebarDisclosure collapses and expands independently of mobileLayoutQuery', () => {
  const { context, els } = disclosureFixture({ mobile: false, backlogCollapsed: true });
  context.applyBacklogSidebarDisclosure(true);
  assert.equal(els.backlogSidebar.hidden, true);
  assert.equal(els.backlogHierarchyToggle.getAttribute('aria-expanded'), 'false');

  // Crossing the 560px mobile threshold must not reopen the collapsed backlog sidebar.
  context.applyMobileDisclosures(false);
  assert.equal(els.backlogSidebar.hidden, true);
  assert.equal(els.backlogHierarchyToggle.getAttribute('aria-expanded'), 'false');

  context.applyBacklogSidebarDisclosure(false);
  assert.equal(els.backlogSidebar.hidden, false);
  assert.equal(els.backlogHierarchyToggle.getAttribute('aria-expanded'), 'true');
});

test('selecting a backlog feature collapses the epics panel at narrow desktop widths', () => {
  const { context, els, renderCount } = disclosureFixture({ mobile: false, backlogCollapsed: true });
  context.setMobileDisclosure(els.backlogHierarchyToggle, els.backlogSidebar, true);
  assert.equal(els.backlogSidebar.hidden, false);

  context.selectBacklogFeature({ title: 'Responsive navigation' });
  assert.equal(els.backlogSidebar.hidden, true);
  assert.equal(els.backlogHierarchyToggle.getAttribute('aria-expanded'), 'false');
  assert.equal(renderCount(), 1);
});

test('backlog table wrapper and headers anchor sr-only cells inside the scroll container', () => {
  const wrapRule = cssSource.match(/\.backlog-table-wrap\s*\{[^}]*\}/);
  const thRule = cssSource.match(/\.backlog-table th\s*\{[^}]*\}/);
  const contentRule = cssSource.match(/\.backlog-content\s*\{[^}]*\}/);
  assert.ok(wrapRule && /position:\s*relative/.test(wrapRule[0]), '.backlog-table-wrap needs position: relative');
  assert.ok(thRule && /position:\s*relative/.test(thRule[0]), '.backlog-table th needs position: relative');
  assert.ok(contentRule && /min-width:\s*0/.test(contentRule[0]), '.backlog-content needs min-width: 0');
});
