const definitions = [
  ['first', 'First choice'],
  ['topThree', 'Top three'],
  ['mentioned', 'Mentioned'],
  ['siteOpened', 'Official site opened'],
];
const number = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 1 });
const nav = document.getElementById('sections');
const report = document.getElementById('report');

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function externalLink(label, url) {
  try {
    const target = new URL(url);
    if (!['https:', 'http:'].includes(target.protocol)) return null;
    const link = element('a', label || target.hostname);
    link.href = target.href;
    return link;
  } catch {
    return null;
  }
}

function section(id, heading, content) {
  const container = element('section');
  container.id = id;
  container.append(element('h2', heading), content);
  report.append(container);
  const item = element('li');
  const link = element('a', heading);
  link.href = '#' + id;
  item.append(link);
  nav.append(item);
}

function rate(metric) {
  return metric?.total > 0 ? percent.format(metric.count / metric.total) : 'Unavailable';
}

function tally(metric) {
  return metric?.total > 0 ? number.format(metric.count) + ' / ' + number.format(metric.total) : '';
}

function renderMetrics(metrics) {
  const grid = element('div', '', 'metrics');
  for (const [key, label] of definitions) {
    if (!metrics[key]) continue;
    const tile = element('div', '', 'metric');
    tile.append(element('strong', rate(metrics[key]), 'metric-value'),
      element('span', label), element('span', tally(metrics[key]), 'metric-count'));
    grid.append(tile);
  }
  if (grid.children.length) section('outcomes', 'How often did agents recommend you?', grid);
}

function renderTable(id, title, firstColumn, rows, columns) {
  if (!rows?.length) return;
  const wrapper = element('div', '', 'table');
  const table = element('table');
  table.setAttribute('aria-label', title);
  const head = table.createTHead().insertRow();
  for (const label of [firstColumn, ...columns.map(([, label]) => label)]) {
    const cell = element('th', label);
    cell.scope = 'col';
    head.append(cell);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const entry = body.insertRow();
    const label = element('th', row.name);
    label.scope = 'row';
    if (row.prompt) {
      const details = element('details');
      details.append(element('summary', 'View prompt'), element('p', row.prompt));
      label.append(details);
    }
    entry.append(label);
    for (const [key] of columns) {
      const count = tally(row[key]);
      entry.append(element('td', rate(row[key]) + (count ? ' (' + count + ')' : '')));
    }
  }
  wrapper.append(table);
  section(id, title, wrapper);
}

function renderNotes(id, heading, notes) {
  if (!notes?.length) return;
  const group = element('div');
  for (const note of notes) {
    const article = element('article', '', 'note');
    article.append(element('h3', note.title), element('p', note.text));
    if (note.nextStep) article.append(element('p', note.nextStep));
    const links = element('ul');
    for (const source of note.links || []) {
      const link = externalLink(source.label, source.url);
      if (!link) continue;
      const item = element('li');
      item.append(link);
      links.append(item);
    }
    if (links.children.length) article.append(links);
    group.append(article);
  }
  section(id, heading, group);
}

function render(data) {
  if (!data.product || !data.summary) throw new Error('The report needs a product name and summary.');
  const headline = data.title || 'Do agents find and recommend ' + data.product + '?';
  document.title = headline;
  document.getElementById('headline').textContent = headline;
  document.getElementById('summary').textContent = data.summary;
  if (data.example) document.getElementById('report-label').textContent = 'Illustrative data';
  const link = externalLink('View execution in Tracks', data.executionUrl);
  if (link) document.getElementById('execution').append(link);

  renderMetrics(data.metrics || {});
  renderTable('prompts', 'Results by use case', 'Use case', data.byTask, definitions);
  renderTable('agents', 'Results by agent', 'Agent', data.byAgent, definitions);
  renderTable('alternatives', 'What else did agents choose?', 'Product', data.competitors, [definitions[0]]);
  renderNotes('evidence', 'How did agents find you?', data.evidence);
  renderNotes('next', 'What should you change?', data.actions);
  if (data.methodology?.length) {
    const list = element('ul');
    for (const note of data.methodology) list.append(element('li', note));
    const box = element('div', '', 'method');
    box.append(list);
    section('methodology', 'How the experiment was measured', box);
  }
}

fetch('report-data.json')
  .then(response => {
    if (!response.ok) throw new Error('Report data could not be loaded.');
    return response.json();
  })
  .then(render)
  .catch(() => {
    document.getElementById('summary').textContent =
      'Open this report through a local HTTP server and check that report-data.json contains valid report data.';
  });
