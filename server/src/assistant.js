const explicitAttendanceIntent = /\b(?:attendance|absent|absence|low attendance|attendance rate|attendance percentage|my absences|my attendance|shortage alerts?|(?:subject|classes?)\b.{0,40}\bshortage)\b/i;
const attendanceClassIntent = /\b(?:how many|number of)\s+(?:more\s+)?classes?\b(?=.{0,80}\b(?:attend|attendance|reach|target|threshold|shortage|left|remaining|missed)\b|.{0,80}\d{1,3}(?:\.\d+)?\s*%)|\bclasses?\s+(?:do i need|should i|must i|am i supposed to)\s+attend\b|\b(?:need|must|should)\s+to\s+attend\b/i;
const attendanceFollowUp = /^(?:(?:and|also)\s+)?(?:what|how)\s+about\s+(?:(?:it|that|those|them)\b|(?:(?:for|at)\s+)?\d{1,3}(?:\.\d+)?\s*%)/i;
const attendanceTargetFollowUp = /^(?:(?:and|also)\s+)?(?:at|with)\s+\d{1,3}(?:\.\d+)?\s*%|^(?:(?:and\s+)?(?:then|it|that|those|them)\b|how many(?:\s+more)?\??|what percentage\??)$/i;

export function isAttendanceRelated(question, history = []) {
  if (explicitAttendanceIntent.test(question) || attendanceClassIntent.test(question)) return true;

  let previousUserQuestion = '';
  for (let index = history.length - 1; index >= 0; index--) {
    if (history[index].role === 'user') {
      previousUserQuestion = history[index].text;
      break;
    }
  }

  return Boolean(
    previousUserQuestion
    && (explicitAttendanceIntent.test(previousUserQuestion) || attendanceClassIntent.test(previousUserQuestion))
    && (attendanceFollowUp.test(question.trim()) || attendanceTargetFollowUp.test(question.trim())),
  );
}
