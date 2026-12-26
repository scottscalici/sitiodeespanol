const { onCall, HttpsError } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');

admin.initializeApp();

const TEACHER = 'scott.scalici@uticak12.org';

// The Reset button in the Gradebook: gives a student a new password without an email, because
// the district's filter stops Firebase's. Only the teacher's own account may use it, and the
// password is never written to the logs.
exports.adminResetPassword = onCall(async ({ auth, data }) => {
  if (auth?.token.email?.toLowerCase() !== TEACHER) {
    throw new HttpsError('permission-denied', 'Solo el profesor puede cambiar contraseñas.');
  }
  const { uid, newPassword } = data || {};
  if (typeof uid !== 'string' || !uid || typeof newPassword !== 'string' || newPassword.length < 6) {
    throw new HttpsError('invalid-argument', 'Elige a un estudiante y una contraseña de al menos 6 caracteres.');
  }
  try {
    await admin.auth().updateUser(uid, { password: newPassword });
  } catch (err) {
    console.error('Password reset failed:', err.code);
    throw new HttpsError('internal', 'No se pudo cambiar la contraseña.');
  }
  return { success: true };
});
