import test from 'node:test';
import assert from 'node:assert/strict';
import { isAttendanceRelated } from '../src/assistant.js';

test('general questions do not request attendance context', () => {
  assert.equal(isAttendanceRelated('Hello, how are you?'), false);
  assert.equal(isAttendanceRelated('Explain React hooks with an example.'), false);
  assert.equal(isAttendanceRelated('How many classes are in React?'), false);
  assert.equal(isAttendanceRelated('How can I prepare for an AI internship?'), false);
});

test('attendance questions request verified attendance context', () => {
  assert.equal(isAttendanceRelated('How many classes do I need to attend to reach 75%?'), true);
  assert.equal(isAttendanceRelated('Which subject has low attendance?'), true);
  assert.equal(isAttendanceRelated('Do I have any shortage alerts?'), true);
});

test('referential attendance follow-ups retain context without carrying it into unrelated topics', () => {
  const attendanceHistory = [{ role: 'user', text: 'How many classes do I need to attend to reach 75%?' }];
  const generalHistory = [{ role: 'user', text: 'Explain binary search.' }];

  assert.equal(isAttendanceRelated('What about 80%?', attendanceHistory), true);
  assert.equal(isAttendanceRelated('What about at 80%?', attendanceHistory), true);
  assert.equal(isAttendanceRelated('What about 80%?', generalHistory), false);
  assert.equal(isAttendanceRelated('Explain React hooks.', attendanceHistory), false);
});
