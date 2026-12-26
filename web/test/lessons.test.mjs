// Every lesson must be internally consistent:
//  - the reference solution passes every check
//  - the starter fails at least one check (otherwise the exercise is pointless)
//  - quizzes have valid answers and explanations
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS } from '../src/content/generated.js';
import { MODULES } from '../src/content/modules.js';
import { grade } from '../src/engine/grade.js';

const moduleIds = new Set(MODULES.map((m) => m.id));

for (const lesson of LESSONS) {
  test(`${lesson.dir}: metadata`, () => {
    assert.ok(moduleIds.has(lesson.module), `unknown module ${lesson.module}`);
    assert.ok(['code', 'debug', 'quiz', 'boss', 'concept', 'master'].includes(lesson.type));
    assert.ok(lesson.theory.length > 200, 'theory too short');
    assert.ok(lesson.task.length > 20, 'task missing ("## Task" section)');
    assert.ok(lesson.xp > 0);
  });
  if (lesson.type === 'master') {
    test(`${lesson.dir}: has every step of a master game`, () => {
      assert.ok(lesson.board?.length > 400, 'needs an "## Over the board" section');
      assert.ok(lesson.local?.verify?.length, 'needs a real-cluster verify');
      assert.ok(lesson.predict?.length >= 3);
      for (const q of lesson.predict) {
        assert.ok(q.options.length >= 3 && q.answer >= 0 && q.answer < q.options.length, q.q);
        assert.ok(q.explain.length > 40);
      }
      const e = lesson.explain;
      assert.ok(e.question && e.senior.length >= 3 && e.staff.length >= 3 && e.rubric.length >= 5);
    });
  }
  if (lesson.quiz) {
    test(`${lesson.dir}: quiz is well-formed`, () => {
      assert.ok(lesson.quiz?.length >= 3, 'quiz needs ≥3 questions');
      for (const q of lesson.quiz) {
        assert.ok(q.options.length >= 3);
        assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length, q.q);
        assert.ok(q.explain?.length > 20, 'explanation missing');
        assert.equal(new Set(q.options).size, q.options.length, 'duplicate options');
      }
    });
    continue;
  }
  test(`${lesson.dir}: solution passes every check`, async () => {
    assert.ok(Object.keys(lesson.solution).length, 'no solution files');
    assert.ok(lesson.checks?.length >= 3, 'needs ≥3 checks');
    const files = { ...lesson.files, ...lesson.solution };
    const r = await grade(lesson, files);
    const failed = r.results.filter((x) => !x.pass);
    assert.deepEqual(failed.map((f) => `${f.id}: ${f.detail ?? ''}`), []);
  });
  test(`${lesson.dir}: starter fails at least one check`, async () => {
    const r = await grade(lesson, lesson.files);
    assert.ok(r.results.some((x) => !x.pass), 'starter already passes — exercise is trivial');
  });
  test(`${lesson.dir}: starter and solution have the same file names`, () => {
    for (const f of Object.keys(lesson.solution)) assert.ok(f in lesson.files, `solution file ${f} missing from starter`);
  });
}
