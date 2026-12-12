const W = '.github/workflows/deploy.yml';
const wf = (yaml) => yaml[W]?.[0] || {};
const job = (yaml, j) => wf(yaml).jobs?.[j] || {};
const runs = (j) => (j.steps || []).map((s) => s.run || '').join('\n');
const needs = (j) => [].concat(j.needs || []);
export default {
  nonK8s: [W],
  simulate: false,
  checks: [
    { id: 'trigger', msg: 'Triggers on push to main and workflow_dispatch', test: ({ yaml }) => { const on = wf(yaml).on || {}; return (on.push?.branches || []).includes('main') && 'workflow_dispatch' in on; } },
    { id: 'perms', msg: 'Top-level permissions: contents read, id-token write (OIDC)', test: ({ yaml }) => wf(yaml).permissions?.contents === 'read' && wf(yaml).permissions?.['id-token'] === 'write' },
    { id: 'build', msg: 'build job runs go test and exposes a `tag` output', test: ({ yaml }) => /go test/.test(runs(job(yaml, 'build'))) && !!job(yaml, 'build').outputs?.tag },
    { id: 'sha', msg: 'Image is tagged with the commit SHA (never latest)', test: ({ files }) => (!/:latest|tag=latest/.test(files[W]) && /github\.sha/.test(files[W])) || 'remove every image `:latest` / tag=latest' },
    { id: 'chain', msg: 'deploy-dev → deploy-test → deploy-prod chained with needs', test: ({ yaml }) => needs(job(yaml, 'deploy-dev')).includes('build') && needs(job(yaml, 'deploy-test')).includes('deploy-dev') && needs(job(yaml, 'deploy-prod')).includes('deploy-test') },
    { id: 'envs', msg: 'Each deploy job declares its `environment`', test: ({ yaml }) => ['dev', 'test', 'prod'].every((e) => { const env = job(yaml, `deploy-${e}`).environment; return env === e || env?.name === e; }) },
    { id: 'helm', msg: 'Each deploy: helm upgrade --install --atomic with values-<env>.yaml and the build tag', test: ({ yaml }) => { const bad = ['dev', 'test', 'prod'].filter((e) => { const r = runs(job(yaml, `deploy-${e}`)); return !(/helm upgrade --install/.test(r) && /--atomic/.test(r) && r.includes(`values-${e}.yaml`) && /needs\.build\.outputs\.tag/.test(r)); }); return bad.length ? `check deploy-${bad.join(', deploy-')}` : true; } },
    { id: 'conc', msg: 'Deploy jobs use concurrency with cancel-in-progress: false', test: ({ yaml }) => ['dev', 'test', 'prod'].every((e) => job(yaml, `deploy-${e}`).concurrency?.['cancel-in-progress'] === false) },
  ],
  local: null,
};
