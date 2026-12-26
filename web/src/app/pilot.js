// Your Second: in chess, a second is the coach who helps you prepare. It guides, never plays the move for you.
// Socratic, step-by-step hints built from the failing check, the simulated
// cluster output and the lesson type. Never prints the solution.

const RULES = [
  [/does not match template `labels`|selector does not match/i, 'Put `spec.selector.matchLabels` and `spec.template.metadata.labels` side by side. Is every selector label also on the template?', 'Selectors are how controllers count their pods. One character off and nothing matches.'],
  [/unknown field "([^"]+)"/i, (m) => `The API server doesn't recognize \`${m[1]}\`. Is that the exact spelling and capitalization? Try \`kubectl explain\` on the parent field.`, 'YAML keys are case-sensitive: `imagePullPolicy`, not `imagePullpolicy`.'],
  [/cannot unmarshal (number|bool)/i, (m) => `Something that must be a string was written as a ${m[1]}. Which values in env, labels or data aren't quoted?`, 'Quote it: `"8080"`, `"true"`.'],
  [/duplicated mapping key|duplicate/i, 'The same key appears twice at the same level. Are two documents missing a `---` between them?', 'Each object in a file is its own YAML document, separated by `---`.'],
  [/tab character/i, 'YAML forbids tabs for indentation. Can you find the line that starts with a tab?', 'Use two spaces per level.'],
  [/CreateContainerConfigError|couldn't find key|configmap "[^"]+" not found|secret "[^"]+" not found/i, 'The container never started, so logs are empty. Which ConfigMap or Secret name and key does the pod ask for, and does that exact name and key exist in the same namespace?', 'Compare every `configMapKeyRef`/`secretKeyRef` with the objects you created.'],
  [/ImagePullBackOff|ErrImagePull|pull access denied/i, 'The node can\'t get the image. Does that exact repository:tag exist, and does the pull policy force a registry download?', '`:latest` or `imagePullPolicy: Always` forces a pull from a registry; KIND images were loaded locally.'],
  [/Pending|FailedScheduling|Insufficient|unbound immediate PersistentVolumeClaims/i, 'The scheduler couldn\'t place the pod. Read the FailedScheduling event: is it CPU/memory, a nodeSelector, or storage?', 'Compare requests to node size (4 CPU, 7.5 GiB), and storageClassName to what exists (`standard`).'],
  [/OOMKilled|Could not reserve enough space|heap/i, 'Exit 137 is the kernel enforcing the memory limit. How much memory does the process actually need, compared with the limit you gave it?', 'The JVM needs heap plus ~100Mi more. Use Mi/Gi units.'],
  [/CrashLoopBackOff|Liveness probe failed/i, 'It starts and then dies or gets killed. What does `kubectl logs --previous` say, and does any probe hit a path or port the app doesn\'t serve?', 'orders-api serves /healthz and /readyz on 8080; ledger serves /health/live and /health/ready on 8081.'],
  [/Readiness probe failed|0\/1|not Ready/i, 'The process runs but never becomes Ready. Which path and port does the readiness probe use, and does the app listen there?', 'Reference ports by name (`port: http`) so they can\'t drift.'],
  [/endpoint|Selector matches no pods|Connection refused/i, 'Traffic has nowhere to go. Does the Service selector match the pod labels exactly, and does targetPort point at the port the app listens on?', '`kubectl get endpoints <svc>` is the fastest check.'],
  [/ingressClassName|Empty reply|503|404/i, 'Walk outside-in: does the Ingress have a class the controller handles, and does its backend port match a Service port?', 'ingress-nginx ignores Ingresses without `ingressClassName: nginx` here.'],
  [/nil pointer evaluating/i, 'A template reads a value under a parent key that doesn\'t exist. Which `.Values.x.y` path is it, and is `x` defined in values.yaml?', 'Every toggle needs a default in values.yaml.'],
  [/function "([^"]+)" not defined/i, (m) => `\`${m[1]}\` isn't a template function. Check the spelling: is it a Sprig function like \`default\`, \`quote\`, \`nindent\`?`, 'Helm uses Go templates + Sprig.'],
  [/Missing required provider|undeclared input variable|No value for required variable|Invalid value for variable/i, 'Terraform needs every provider pinned and every variable declared and given a value. Which block or tfvars entry is missing?', 'Read the boxed error in the Terraform tab.'],
];

export function pilotIntro(lesson) {
  if (lesson.quiz) return 'Read it top to bottom. The checkpoint questions come straight from the bold ideas. If you miss one, the explanation tells you why.';
  if (lesson.type === 'master') return 'No starter to lean on this time. Commit your predictions first, then write one piece, run the checks, and add the next piece.';
  if (lesson.type === 'boss') return 'Time trouble. Several things are broken at once. Fix the first error you see, run again, and repeat. Change one thing at a time.';
  if (lesson.type === 'debug') return 'Don\'t fix blindly. Press Run on the broken files first, find the FIRST error, and fix only that.';
  return 'Start by pressing Run on the starter files. The checks and the simulated cluster show you what\'s missing before you write a line.';
}

/**
 * Hints for the current state. level 0 = a question, 1 = a nudge, 2 = where to look.
 * Returns { text } or null when nothing is failing.
 */
export function pilotHint(lesson, result, level = 0) {
  if (!result) return { text: pilotIntro(lesson), done: false };
  const failing = result.results.filter((r) => !r.pass);
  if (!failing.length) return { text: 'Clean run, every check is green. Before moving on: could you explain to a teammate *why* each check passes?', done: true };
  const first = failing[0];
  const hay = [first.detail, first.msg, result.outputs?.kubectl, result.outputs?.helm, result.outputs?.terraform].filter(Boolean).join('\n');
  for (const [re, q, nudge] of RULES) {
    const m = hay.match(re);
    if (!m) continue;
    const question = typeof q === 'function' ? q(m) : q;
    if (level === 0) return { text: question };
    if (level === 1) return { text: `${nudge}${first.hint ? `\n\n${first.hint}` : ''}` };
    break;
  }
  if (level === 0) return { text: `Look at the first failing check: “${first.msg.replace(/`/g, '')}”. What does the output say about it?` };
  if (level === 1) return { text: first.hint || (first.detail ? `The detail says: ${first.detail.split('\n')[0]}` : 'Compare your file with the task list, one bullet at a time.') };
  const tab = result.outputs?.kubectl ? 'kubectl' : result.outputs?.helm ? 'helm template' : 'terraform plan';
  const err = result.errors?.[0];
  return { text: err?.line ? `Go to ${err.file} line ${err.line}. The parser stopped there: ${err.message}` : `Open the ${tab} tab and read it top to bottom. The first error or the Events table names the problem. Still stuck? An Engine eval shows the reference solution without losing Elo.` };
}
