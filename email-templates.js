/* =================================================================
   My Health Journal — Email Templates (one source for every email)
   =================================================================
   This file is used in two places:
   - the Worker writes every real email with it (worker/worker.js imports it)
   - the app shows the list of emails and previews with it

   1. Shared look (header, footer, CSS)
   2. Registry (name, trigger, type)
   3. Bodies
   4. renderEmailTemplate(name, user, data)  -> { subject, title, summary, htmlBody }
   5. sendEmailTemplate(name, user, data)    -> asks the Worker to send it (app only)

   Every value a person typed is escaped. Only the lists built here are HTML.
   Needs health-ranges.js to be loaded first.
   ================================================================= */
(function (root) {
'use strict';

const MHJ_RAW = 'https://raw.githubusercontent.com/myhealthjournalapp/MyHealthJournal/main/';
const MHJ_EMAIL_LOGO_URL = MHJ_RAW + 'reporting-logo.png';
const MHJ_WHITEMOON_URL = 'https://share.google/bWfGrw0Q622ZebL1s';
const MHJ_ASAD_URL = 'https://share.google/jHB4SvgAeMeM0FXPk';

const LINK = 'color:#B45309;text-decoration:underline;';
const BRAND = 'color:#B45309;font-weight:bold;';

const MHJ_EMAIL_STYLE = `
  body { font-family: Arial, Helvetica, sans-serif; font-size: 16px; line-height: 24px; color: #101A31; margin: 0; padding: 0; background-color: #F8FAF9; }
  .container { max-width: 520px; margin: 16px auto; padding: 24px; background-color: #ffffff; border-radius: 16px; }
  .header { padding: 0 0 16px 0; text-align: center; }
  .logo { width: 220px; max-width: 80%; height: auto; display: block; margin: 0 auto; }
  p { margin: 0 0 16px 0; }
  ol, ul { margin: 0 0 16px 0; padding-left: 24px; }
  li { margin: 0 0 8px 0; }
  .code { font-size: 32px; line-height: 40px; font-weight: bold; color: #101A31; background: #FFF1E0; border-radius: 12px; text-align: center; padding: 16px; margin: 0 0 16px 0; letter-spacing: 6px; }
  .journal-highlight { color: #B45309; font-weight: bold; }
  .rows { width: 100%; border-collapse: collapse; margin: 0 0 16px 0; }
  .rows td { padding: 12px 0; border-bottom: 1px solid #EDF2F7; vertical-align: top; }
  .footer { text-align: center; font-size: 12px; line-height: 20px; color: #5B6678; margin-top: 24px; padding-top: 16px; border-top: 1px solid #EDF2F7; }
  .footer p { margin: 0 0 8px 0; }
`;

const mhjEmailHeader = () => `<div class="header"><img src="${MHJ_EMAIL_LOGO_URL}" alt="My Health Journal" class="logo" width="220"></div>`;

const mhjEmailFooter = year => `
  <div class="footer">
    <p>Developed &amp; maintained by<br>
      <a href="${MHJ_WHITEMOON_URL}" target="_blank" rel="noopener" style="${LINK}">WhiteMoon Jeweller</a> |
      <a href="${MHJ_ASAD_URL}" target="_blank" rel="noopener" style="${LINK}">Asad Jewellers, Okara</a></p>
    <p>
      <img src="${MHJ_RAW}whatsapp_icon.png" alt="" width="12" height="12" style="vertical-align:middle;border:0;"> <a href="https://wa.me/923110177836" style="${LINK}">+92 311 0177836</a> |
      <img src="${MHJ_RAW}email_icon.png" alt="" width="12" height="12" style="vertical-align:middle;border:0;"> <a href="mailto:myhealthjournalapp@gmail.com" style="${LINK}">myhealthjournalapp@gmail.com</a></p>
    <p>&copy; ${year} My Health Journal. All rights reserved.</p>
  </div>`;

const MHJ_EMAIL_CLOSING = `
  <p>Thank you for using <span class="journal-highlight">My Health Journal</span>.</p>
  <p>The <span class="journal-highlight">My Health Journal</span> Team</p>
`;

/* Names, used as the subject and the bell title. */
const EMAIL_TEMPLATES = {
  OTP_VERIFICATION: 'OTP Verification',
  WELCOME: 'Welcome',
  FORGOT_PASSWORD_OTP: 'Forgot Password OTP',
  FORGOT_PIN_OTP: 'Forgot PIN OTP',
  PSWD_RESET_REQUEST: 'Password Reset Requested',
  PIN_RESET_REQUEST: 'PIN Reset Requested',
  PASSWORD_CHANGE_CONFIRMATION: 'Password Change Confirmation',
  PIN_CHANGE_CONFIRMATION: 'PIN Change Confirmation',
  PRIMARY_EMAIL_CHANGED: 'Primary Email Changed',
  RECOVERY_EMAIL_CHANGED: 'Recovery Email Changed',
  PRIMARY_EMAIL_VERIFIED: 'Primary Email Verified',
  RECOVERY_EMAIL_VERIFIED: 'Recovery Email Verified',
  BACKUP_CODES_GENERATED: 'Backup Codes Generated',
  BACKUP_CODES_USED: 'Backup Codes Used',
  BACKUP_CODES_REMAINING: 'Backup Codes Remaining',
  ACCOUNT_RECOVERED: 'Account Recovered',
  LOGIN_ALERT: 'Login Alert',
  LOGOUT: 'Logged Out',
  DEVICE_ADDED: 'Device Added',
  SUSPICIOUS_ACTIVITY: 'Suspicious Activity',
  SECURITY_ALERT: 'Security Alert',
  TWO_FA_ENABLE: '2FA Enable',
  TWO_FA_DISABLE: '2FA Disable',
  SECURITY_KEY_ADDED: 'Security Key Added',
  PIN_ENABLED_TOGGLE_TURNED_ON: 'PIN Enabled',
  PIN_DISABLED_TOGGLE_TURNED_OFF: 'PIN Disabled',
  PROFILE_UPDATED: 'Profile Updated',
  READING_CREATED: 'Reading Created',
  READING_UPDATED: 'Reading Updated',
  READING_DELETED: 'Reading Deleted',
  READING_REMINDER: 'Reading Reminder',
  DATA_SYNC_COMPLETE: 'Data Sync Complete',
  FULL_DATA_BACKUP_CONFIRMATION: 'Full Data Backup Confirmation',
  BACKUP_FAILED: 'Backup Failed',
  AUTO_BACKUP_ENABLED: 'Auto Backup Enabled',
  AUTO_BACKUP_DISABLED: 'Auto Backup Disabled',
  AUTO_BACKUP_COMPLETED: 'Auto Backup Completed',
  AUTO_BACKUP_SCHEDULE_CHANGED: 'Auto Backup Schedule Changed',
  DATA_EXPORT_READY: 'Data Export Ready',
  CHANGE_LOGS_DOWNLOADED: 'Change Logs Downloaded',
  EMAIL_LOGS_DOWNLOADED: 'Email Logs Downloaded',
  DATA_IMPORTED: 'Data Imported',
  GOOGLE_DRIVE_CONNECTED: 'Google Drive Connected',
  MEDICAL_RECORD_ADDED: 'Medical Record Added',
  MEDICAL_RECORD_REMOVED: 'Medical Record Removed',
  DAILY_SUMMARY: 'Daily Summary',
  WEEKLY_SUMMARY: 'Weekly Summary',
  FORTNIGHTLY_SUMMARY: 'Fortnightly Summary',
  MONTHLY_SUMMARY: 'Monthly Summary',
  ACCOUNT_DELETION_REQUEST: 'Account Deletion Requested',
  ACCOUNT_DELETED_CONFIRMATION: 'Account Deleted Confirmation',
  LOCAL_DATA_CLEARED: 'Local Data Cleared',
  JOURNAL_CLEARED: 'Journal Cleared',
  DEVELOPER_NOTIFICATION: 'Administrator Notification'
};

/* When each email is sent. */
const EMAIL_TRIGGERS = {
  OTP_VERIFICATION: { trigger: 'You sign up, or you check an email address.', type: 'Security' },
  WELCOME: { trigger: 'Your new account is ready.', type: 'Routine' },
  FORGOT_PASSWORD_OTP: { trigger: 'You tap Forgot password and ask for a code.', type: 'Security' },
  FORGOT_PIN_OTP: { trigger: 'You tap Forgot PIN and ask for a code.', type: 'Security' },
  PSWD_RESET_REQUEST: { trigger: 'A password code was sent.', type: 'Security' },
  PIN_RESET_REQUEST: { trigger: 'A PIN code was sent.', type: 'Security' },
  PASSWORD_CHANGE_CONFIRMATION: { trigger: 'Your password was changed.', type: 'Security' },
  PIN_CHANGE_CONFIRMATION: { trigger: 'Your PIN was changed.', type: 'Security' },
  PRIMARY_EMAIL_CHANGED: { trigger: 'You confirmed a new primary email.', type: 'Security' },
  RECOVERY_EMAIL_CHANGED: { trigger: 'You changed the recovery email.', type: 'Security' },
  PRIMARY_EMAIL_VERIFIED: { trigger: 'You entered the code for your primary email.', type: 'Routine' },
  RECOVERY_EMAIL_VERIFIED: { trigger: 'You entered the code for your recovery email.', type: 'Routine' },
  BACKUP_CODES_GENERATED: { trigger: 'You made a new backup code.', type: 'Security' },
  BACKUP_CODES_USED: { trigger: 'Your backup code was used.', type: 'Security' },
  BACKUP_CODES_REMAINING: { trigger: 'No unused backup code is left.', type: 'Security' },
  ACCOUNT_RECOVERED: { trigger: 'You got back in with a backup code.', type: 'Security' },
  LOGIN_ALERT: { trigger: 'You log in with your password.', type: 'Security' },
  LOGOUT: { trigger: 'You tap Log out.', type: 'Routine' },
  DEVICE_ADDED: { trigger: 'You log in on a device or browser for the first time.', type: 'Security' },
  SUSPICIOUS_ACTIVITY: { trigger: 'A wrong password, code or backup code was entered 5 times.', type: 'Security' },
  SECURITY_ALERT: { trigger: 'A wrong PIN was entered 5 times.', type: 'Security' },
  TWO_FA_ENABLE: { trigger: 'Not in use yet. Two-step login is not in the app.', type: 'Security' },
  TWO_FA_DISABLE: { trigger: 'Not in use yet. Two-step login is not in the app.', type: 'Security' },
  SECURITY_KEY_ADDED: { trigger: 'Not in use yet. Security keys are not in the app.', type: 'Security' },
  PIN_ENABLED_TOGGLE_TURNED_ON: { trigger: 'You turn the PIN on.', type: 'Routine' },
  PIN_DISABLED_TOGGLE_TURNED_OFF: { trigger: 'You turn the PIN off.', type: 'Security' },
  PROFILE_UPDATED: { trigger: 'You save a change in your profile.', type: 'Routine' },
  READING_CREATED: { trigger: 'You save a reading.', type: 'Routine' },
  READING_UPDATED: { trigger: 'You change a reading.', type: 'Routine' },
  READING_DELETED: { trigger: 'You delete a reading.', type: 'Routine' },
  READING_REMINDER: { trigger: 'Between 8 AM and 10 PM Pakistan time, when a reading is missing. Only if reminders are on.', type: 'Routine' },
  DATA_SYNC_COMPLETE: { trigger: 'Readings saved without internet reach your account.', type: 'Routine' },
  FULL_DATA_BACKUP_CONFIRMATION: { trigger: 'You back up to Google Drive.', type: 'Routine' },
  BACKUP_FAILED: { trigger: 'A backup did not finish.', type: 'Security' },
  AUTO_BACKUP_ENABLED: { trigger: 'You turn automatic backup on.', type: 'Routine' },
  AUTO_BACKUP_DISABLED: { trigger: 'You turn automatic backup off.', type: 'Routine' },
  AUTO_BACKUP_COMPLETED: { trigger: 'An automatic backup finished.', type: 'Routine' },
  AUTO_BACKUP_SCHEDULE_CHANGED: { trigger: 'You change how often the automatic backup runs.', type: 'Routine' },
  DATA_EXPORT_READY: { trigger: 'You make a PDF, CSV or backup file.', type: 'Routine' },
  CHANGE_LOGS_DOWNLOADED: { trigger: 'You download the activity log.', type: 'Routine' },
  EMAIL_LOGS_DOWNLOADED: { trigger: 'You download the email log.', type: 'Routine' },
  DATA_IMPORTED: { trigger: 'You import a backup file.', type: 'Routine' },
  GOOGLE_DRIVE_CONNECTED: { trigger: 'You connect your Google Drive.', type: 'Routine' },
  MEDICAL_RECORD_ADDED: { trigger: 'You add a medical record.', type: 'Routine' },
  MEDICAL_RECORD_REMOVED: { trigger: 'You remove a medical record.', type: 'Routine' },
  DAILY_SUMMARY: { trigger: 'Every day at 10 PM Pakistan time, if you recorded that day and it is on.', type: 'Routine' },
  WEEKLY_SUMMARY: { trigger: 'Every Monday at 12 noon Pakistan time, if it is on.', type: 'Routine' },
  FORTNIGHTLY_SUMMARY: { trigger: 'Every second Monday at 12 noon Pakistan time, if it is on.', type: 'Routine' },
  MONTHLY_SUMMARY: { trigger: 'On the 1st of the month at 12 noon Pakistan time, if it is on.', type: 'Routine' },
  ACCOUNT_DELETION_REQUEST: { trigger: 'You confirm that you want to delete your account.', type: 'Security' },
  ACCOUNT_DELETED_CONFIRMATION: { trigger: 'Your account was deleted.', type: 'Security' },
  LOCAL_DATA_CLEARED: { trigger: 'You remove your account from this device.', type: 'Routine' },
  JOURNAL_CLEARED: { trigger: 'You delete all readings but keep the account.', type: 'Routine' },
  DEVELOPER_NOTIFICATION: { trigger: 'Administrator only: an account was made or deleted, or a journal was cleared.', type: 'Routine' }
};

const EMAIL_BODIES = {
  OTP_VERIFICATION: `<p>Hello {{name}},</p><p>To complete your verification, please use the following One Time Password (OTP):</p><div class="code">{{otp}}</div><p>This OTP is valid for <strong>15 minutes</strong> and can be used once. Do not share it with anyone.</p><p>If you did not request this code, you can safely ignore this email. <span class="journal-highlight">My Health Journal</span> will never contact you about this email or ask for any login codes or links. Beware of phishing scams.</p>`,

  WELCOME: `<p>Hello {{name}},</p><p>Welcome to <span class="journal-highlight">My Health Journal</span>. Your account is ready.</p><p>You can record your blood pressure, pulse and blood glucose, see your trends, and make a report for your doctor.</p>`,

  FORGOT_PASSWORD_OTP: `<p>Hello {{name}},</p><p>We received a request to reset your password. Please use the following One Time Password (OTP) to continue:</p><div class="code">{{otp}}</div><p>This OTP is valid for <strong>15 minutes</strong> and can be used once.</p><p>If you did not request a password reset, please ignore this email and consider changing your password for added security.</p>`,

  FORGOT_PIN_OTP: `<p>Hello {{name}},</p><p>We received a request to reset your app PIN. Please use the following One Time Password (OTP) to continue:</p><div class="code">{{otp}}</div><p>This OTP is valid for <strong>15 minutes</strong> and can be used once.</p><p>If you did not request a PIN reset, please ignore this email.</p>`,

  PSWD_RESET_REQUEST: `<p>Hello {{name}},</p><p>We received a request to reset your account password on {{timestamp}}.</p><p>If you made this request, follow the steps in the app to set a new password.</p><p>If you did not request this, please ignore this email and consider changing your password.</p>`,

  PIN_RESET_REQUEST: `<p>Hello {{name}},</p><p>We received a request to reset your app PIN on {{timestamp}}.</p><p>If you made this request, no further action is needed — follow the steps in the app.</p><p>If you did not request this, please ignore this email and consider changing your password.</p>`,

  PASSWORD_CHANGE_CONFIRMATION: `<p>Hello {{name}},</p><p>Your account password was successfully changed on {{timestamp}}.</p><p>If you made this change, no further action is needed. You can continue using the app normally.</p><p>If you did not make this change, please reset your password immediately and review the security settings on your account. Contact us right away if you suspect unauthorized access.</p>`,

  PIN_CHANGE_CONFIRMATION: `<p>Hello {{name}},</p><p>Your account PIN was successfully changed on {{timestamp}}.</p><p>If you made this change, no further action is needed.</p><p>If you did not make this change, please reset your PIN immediately and review your account security.</p>`,

  PRIMARY_EMAIL_CHANGED: `<p>Hello {{name}},</p><p>The primary email on your account was changed on {{timestamp}}.</p><p>Previous email: {{oldEmail}}<br>New email: {{newEmail}}</p><p>If you made this change, no further action is needed.</p><p>If you did not, please contact us immediately and review your account security.</p>`,

  RECOVERY_EMAIL_CHANGED: `<p>Hello {{name}},</p><p>The recovery email on your account was changed on {{timestamp}}.</p><p>New recovery email: {{newEmail}}</p><p>Your recovery email is used to regain access to your account if you forget your password or PIN. If you did not make this change, please contact us immediately.</p>`,

  PRIMARY_EMAIL_VERIFIED: `<p>Hello {{name}},</p><p>Your primary email ({{email}}) has been successfully verified.</p><p>We will send your codes and security messages to this address.</p>`,

  RECOVERY_EMAIL_VERIFIED: `<p>Hello {{name}},</p><p>Your recovery email ({{email}}) has been successfully verified.</p><p>If you lose access to your primary email, this address can help you get back in.</p>`,

  BACKUP_CODES_GENERATED: `<p>Hello {{name}},</p><p>A new backup code was made for your account on {{timestamp}}.</p><p>You can see it again in <strong>Profile → Security</strong> on the phone where you made it. Keep a copy in a safe place. It works once, and it lets you back in if you cannot open your email.</p><p>Your earlier backup code no longer works.</p><p>If you did not do this, change your password now from <strong>Profile → Security</strong>.</p>`,

  BACKUP_CODES_USED: `<p>Hello {{name}},</p><p>Your backup code was used on {{timestamp}} for: <strong>{{action}}</strong>.</p><p>If this was not you, change your password and PIN now from <strong>Profile → Security</strong>, then make a new backup code.</p>`,

  BACKUP_CODES_REMAINING: `<p>Hello {{name}},</p><p>You have {{remaining}} backup codes left as of {{timestamp}}.</p><p>Each code works once. Make a new one now, so you can always get back in:</p><ol><li>Open <span class="journal-highlight">My Health Journal</span>.</li><li>Tap <strong>Profile</strong>, then <strong>Security</strong>.</li><li>Tap <strong>Make a new backup code</strong> and keep it safe.</li></ol>`,

  ACCOUNT_RECOVERED: `<p>Hello {{name}},</p><p>Your account was recovered with a backup code on {{timestamp}}.</p><p>Please make a new backup code from <strong>Profile → Security</strong>. If this was not you, contact us at once.</p>`,

  LOGIN_ALERT: `<p>Hello {{name}},</p><p>A new login to your account was recorded on {{timestamp}}.</p><p><strong>Login method:</strong> {{loginMethod}}</p><p><strong>Device:</strong> {{device}}</p><p>If this was you, no action is needed.</p><p>If you did not log in, please change <strong>both</strong> your password and PIN immediately using these steps:</p><ol><li>Open <span class="journal-highlight">My Health Journal</span>.</li><li>Tap <strong>Profile</strong>, then <strong>Security</strong>.</li><li>Set a new password, then set a new PIN.</li></ol>`,

  LOGOUT: `<p>Hello {{name}},</p><p>You were signed out of <span class="journal-highlight">My Health Journal</span> on {{timestamp}}.</p><p>If you did not sign out, please change your password immediately.</p>`,

  DEVICE_ADDED: `<p>Hello {{name}},</p><p>A new device was used to sign in to your account on {{timestamp}}.</p><p><strong>Device:</strong> {{device}}</p><p>If this was you, no action is needed.</p><p>If you did not recognise this device, please change <strong>both</strong> your password and PIN immediately from <strong>Profile → Security</strong>.</p>`,

  SUSPICIOUS_ACTIVITY: `<p>Hello {{name}},</p><p>Someone may have tried to open your account on {{timestamp}}. {{alert}}</p><p>We have paused further tries for a while. This does not mean that anyone got in.</p><p>If this was you, no action is needed. If not, change your password and PIN from <strong>Profile → Security</strong>.</p>`,

  SECURITY_ALERT: `<p>Hello {{name}},</p><p>Your PIN was locked on {{timestamp}}. {{alert}}</p><p><strong>Device:</strong> {{device}}</p><p>To protect you, the app now asks for your password on this device. After you enter it, your PIN works again.</p><p>If this was not you, change your password and PIN from <strong>Profile → Security</strong>.</p>`,

  TWO_FA_ENABLE: `<p>Hello {{name}},</p><p>Two-step login was turned on, {{timestamp}}.</p><p>When you log in on a new device, we ask for your password and then for a code from your email.</p><p>If this was not you, change your password now.</p>`,

  TWO_FA_DISABLE: `<p>Hello {{name}},</p><p>Two-step login was turned off, {{timestamp}}.</p><p>Your password or PIN alone now opens your account. If this was not you, change your password now and turn it on again.</p>`,

  SECURITY_KEY_ADDED: `<p>Hello {{name}},</p><p>A security key was added to your account on {{timestamp}}.</p><p>If you did not add this key, change your password now and contact us.</p>`,

  PIN_ENABLED_TOGGLE_TURNED_ON: `<p>Hello {{name}},</p><p>Your app PIN was turned on, {{timestamp}}.</p><p>The app asks for your 5-digit PIN one hour after you last entered your PIN or password.</p><p>You can turn it off from <strong>Profile → Security</strong>.</p>`,

  PIN_DISABLED_TOGGLE_TURNED_OFF: `<p>Hello {{name}},</p><p>Your app PIN was turned off, {{timestamp}}.</p><p>The app now asks for your <strong>password</strong> instead. If this was not you, change your password now and turn the PIN on again from <strong>Profile → Security</strong>.</p>`,

  PROFILE_UPDATED: `<p>Hello {{name}},</p><p>Your profile was updated on {{timestamp}}.</p><p><strong>Changes made:</strong></p><div>{{changesDetailed}}</div><p>If you did not make these changes, please contact us immediately.</p>`,

  READING_CREATED: `<p>Hello {{name}},</p><p>Your reading was saved for {{readingTimestamp}}.</p>{{readingRows}}<p>You can see it in <strong>History</strong> at any time.</p>`,

  READING_UPDATED: `<p>Hello {{name}},</p><p>Your reading for {{readingTimestamp}} was changed. It now shows:</p>{{readingRows}}<p>You can see it in <strong>History</strong> at any time.</p>`,

  READING_DELETED: `<p>Hello {{name}},</p><p>{{deletedWhat}} deleted from your account.</p><p>If you did not do this, please review your account activity.</p>`,

  READING_REMINDER: `<p>Hello {{name}},</p><p>{{reminderTitle}}: you have not recorded these yet.</p>{{reminderItems}}<p>Regular readings help you and your doctor see clear trends. You can turn reminders off from <strong>Profile → Emails &amp; Reminders</strong>.</p>`,

  DATA_SYNC_COMPLETE: `<p>Hello {{name}},</p><p>{{readingsCount}} readings that you saved without internet are now in your account, {{timestamp}}.</p>`,

  FULL_DATA_BACKUP_CONFIRMATION: `<p>Hello {{name}},</p><p>Your backup finished on {{timestamp}} with {{readingsCount}} readings.</p><p><strong>Saved to:</strong> {{savedTo}}</p>`,

  BACKUP_FAILED: `<p>Hello {{name}},</p><p>Your backup attempt on {{timestamp}} did not complete.</p><p><strong>Error:</strong> {{error}}</p><p>Please check your internet connection and Google Drive access, then try the backup again from the app.</p>`,

  AUTO_BACKUP_ENABLED: `<p>Hello {{name}},</p><p>Automatic backup was enabled on {{timestamp}}.</p><p>Your data will now be backed up <strong>{{backupInterval}}</strong> while the app is open. Keep Google Drive connected to ensure both copies are saved.</p><p>You can change this schedule at any time from <strong>Profile → Backup &amp; Exports → Automatic Backup</strong>.</p>`,

  AUTO_BACKUP_DISABLED: `<p>Hello {{name}},</p><p>Automatic backup was disabled on {{timestamp}}.</p><p>You can re-enable it at any time from <strong>Profile → Backup &amp; Exports → Automatic Backup</strong>.</p>`,

  AUTO_BACKUP_COMPLETED: `<p>Hello {{name}},</p><p>Your automatic backup finished on {{timestamp}} with {{readingsCount}} readings.</p><p><strong>Saved to:</strong> {{savedTo}}</p>`,

  AUTO_BACKUP_SCHEDULE_CHANGED: `<p>Hello {{name}},</p><p>Your automatic backup schedule was updated on {{timestamp}}.</p><p><strong>Previous schedule:</strong> {{oldInterval}}</p><p><strong>New schedule:</strong> {{newInterval}}</p><p>Supported intervals include Daily, Every 3 Days, Every 7 Days, Every 14 Days, Every 30 Days, Every 60 Days, Every 90 Days, Every 180 Days, and Custom (any number of days you choose).</p><p>You can change this at any time from <strong>Profile → Backup &amp; Exports → Automatic Backup</strong>.</p>`,

  DATA_EXPORT_READY: `<p>Hello {{name}},</p><p>Your {{exportType}} was made on {{timestamp}}.</p><p><strong>Saved to:</strong> {{savedTo}}</p>`,

  CHANGE_LOGS_DOWNLOADED: `<p>Hello {{name}},</p><p>Your change log export was generated on {{timestamp}}.</p><p><strong>Date range:</strong> {{logRange}}</p><p><strong>Log types included:</strong> {{logTypes}}</p><p>The file contains your account activity history for the selected range.</p>`,

  EMAIL_LOGS_DOWNLOADED: `<p>Hello {{name}},</p><p>Your email log was downloaded on {{timestamp}}.</p><p>It lists the emails that <span class="journal-highlight">My Health Journal</span> sent to {{email}}.</p>`,

  DATA_IMPORTED: `<p>Hello {{name}},</p><p>Your backup file was imported on {{timestamp}}.</p><p><strong>Profile details from the backup:</strong></p><ul><li>Name: {{importedName}}</li><li>Primary Email: {{importedEmail}}</li><li>Recovery Email: {{importedRecoveryEmail}}</li><li>Phone: {{importedPhone}}</li></ul><p><strong>Readings imported:</strong> {{readingsCount}}</p><p><strong>Avatar imported:</strong> {{avatarImported}}</p><p><strong>Settings imported:</strong> {{settingsImported}}</p><p><strong>Backup version:</strong> {{backupVersion}}</p><p><strong>Backup exported at:</strong> {{backupExportedAt}}</p>`,

  GOOGLE_DRIVE_CONNECTED: `<p>Hello {{name}},</p><p>Your Google Drive was connected on {{timestamp}}.</p><p><strong>Connected account:</strong> {{driveEmail}}</p><p>Your backups and exports will be saved in the folder <em>My Health Journal</em> in your Drive. A copy is also kept in the Administrator's Drive.</p><p>You can disconnect at any time from <strong>Profile → Backup &amp; Exports</strong>.</p>`,

  MEDICAL_RECORD_ADDED: `<p>Hello {{name}},</p><p>A medical record was added on {{recordUploadedAt}}.</p><p><strong>Title:</strong> {{recordTitle}}<br><strong>Size:</strong> {{recordSize}}</p><p><strong>Saved to:</strong> {{savedTo}}</p>`,

  MEDICAL_RECORD_REMOVED: `<p>Hello {{name}},</p><p>A medical record was removed from your account on {{recordRemovedAt}}.</p><p><strong>Title:</strong> {{recordTitle}}</p><p>If you did not remove this record, please contact us immediately.</p>`,

  DAILY_SUMMARY: `<p>Hello {{name}},</p><p>Here is your daily health summary.</p>{{summaryRows}}<p>You can see charts for any period in <strong>Trends</strong>.</p>`,

  WEEKLY_SUMMARY: `<p>Hello {{name}},</p><p>Here is your weekly health summary.</p>{{summaryRows}}<p>You can see charts for any period in <strong>Trends</strong>.</p>`,

  FORTNIGHTLY_SUMMARY: `<p>Hello {{name}},</p><p>Here is your fortnightly health summary.</p>{{summaryRows}}<p>You can see charts for any period in <strong>Trends</strong>.</p>`,

  MONTHLY_SUMMARY: `<p>Hello {{name}},</p><p>Here is your monthly health summary.</p>{{summaryRows}}<p>You can see charts for any period in <strong>Trends</strong>.</p>`,

  ACCOUNT_DELETION_REQUEST: `<p>Hello {{name}},</p><p>We received your request to delete your <span class="journal-highlight">My Health Journal</span> account on {{timestamp}}.</p><p><strong>Backup:</strong> {{backupChoice}}</p><p>The account is being deleted now. After that, the data cannot be brought back.</p><p>If you did not ask for this, please contact us at once.</p>`,

  ACCOUNT_DELETED_CONFIRMATION: `<p>Hello {{name}},</p><p>Your <span class="journal-highlight">My Health Journal</span> account was permanently deleted on {{timestamp}}.</p><p><strong>Backup taken before deletion:</strong> {{backupChoice}}</p><p>Your profile, readings, logs and notifications were removed from our database. Files in your own Google Drive or on your device are still yours and were not changed.</p><p>If you did not ask for this, please contact us at once.</p>`,

  LOCAL_DATA_CLEARED: `<p>Hello {{name}},</p><p>Your locally stored data was cleared from this device on {{timestamp}}.</p><p>Your cloud account and readings remain available. Sign in again to restore them.</p>`,

  JOURNAL_CLEARED: `<p>Hello {{name}},</p><p>Your journal was cleared on {{timestamp}}.</p><p>All readings have been removed from your account. Your profile and account remain active.</p><p>If you did not perform this action, please contact us immediately.</p>`,

  DEVELOPER_NOTIFICATION: `<p>Administrator Notification</p><p>An audited action was recorded on the platform. This email is sent only to the Administrator for support and account-safety purposes.</p><p><strong>Action:</strong> {{action}}</p><p><strong>User:</strong> {{name}} ({{email}})</p><p><strong>Time:</strong> {{timestamp}}</p>`
};

/* -----------------------------------------------------------------
   GROUPS — order and headings of the email list page
   ----------------------------------------------------------------- */
const EMAIL_GROUPS = [
  ['Sign-up and codes', ['OTP_VERIFICATION', 'WELCOME', 'FORGOT_PASSWORD_OTP', 'FORGOT_PIN_OTP', 'PSWD_RESET_REQUEST', 'PIN_RESET_REQUEST', 'PASSWORD_CHANGE_CONFIRMATION', 'PIN_CHANGE_CONFIRMATION']],
  ['Email address', ['PRIMARY_EMAIL_CHANGED', 'RECOVERY_EMAIL_CHANGED', 'PRIMARY_EMAIL_VERIFIED', 'RECOVERY_EMAIL_VERIFIED']],
  ['Backup code', ['BACKUP_CODES_GENERATED', 'BACKUP_CODES_USED', 'BACKUP_CODES_REMAINING', 'ACCOUNT_RECOVERED']],
  ['Login and security', ['LOGIN_ALERT', 'LOGOUT', 'DEVICE_ADDED', 'SUSPICIOUS_ACTIVITY', 'SECURITY_ALERT', 'PIN_ENABLED_TOGGLE_TURNED_ON', 'PIN_DISABLED_TOGGLE_TURNED_OFF', 'TWO_FA_ENABLE', 'TWO_FA_DISABLE', 'SECURITY_KEY_ADDED']],
  ['Profile and readings', ['PROFILE_UPDATED', 'READING_CREATED', 'READING_UPDATED', 'READING_DELETED', 'READING_REMINDER', 'DATA_SYNC_COMPLETE']],
  ['Backup', ['FULL_DATA_BACKUP_CONFIRMATION', 'BACKUP_FAILED', 'AUTO_BACKUP_ENABLED', 'AUTO_BACKUP_DISABLED', 'AUTO_BACKUP_COMPLETED', 'AUTO_BACKUP_SCHEDULE_CHANGED', 'GOOGLE_DRIVE_CONNECTED']],
  ['Files', ['DATA_EXPORT_READY', 'CHANGE_LOGS_DOWNLOADED', 'EMAIL_LOGS_DOWNLOADED', 'DATA_IMPORTED', 'MEDICAL_RECORD_ADDED', 'MEDICAL_RECORD_REMOVED']],
  ['Summaries', ['DAILY_SUMMARY', 'WEEKLY_SUMMARY', 'FORTNIGHTLY_SUMMARY', 'MONTHLY_SUMMARY']],
  ['Account and data', ['ACCOUNT_DELETION_REQUEST', 'ACCOUNT_DELETED_CONFIRMATION', 'LOCAL_DATA_CLEARED', 'JOURNAL_CLEARED', 'DEVELOPER_NOTIFICATION']]
];

/* Templates that exist but have no feature in the app yet. */
const EMAIL_NOT_IN_USE = ['TWO_FA_ENABLE', 'TWO_FA_DISABLE', 'SECURITY_KEY_ADDED'];

/* One-time codes: the code must never appear in a notification. */
const EMAIL_CODES = ['OTP_VERIFICATION', 'FORGOT_PASSWORD_OTP', 'FORGOT_PIN_OTP'];

/* -----------------------------------------------------------------
   HELPERS
   ----------------------------------------------------------------- */
function mhjEscape(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* Dates arrive as ISO text and are shown in the person's own time zone. */
function mhjFormatWhen(value, timeZone) {
  const text = value == null || value === '' ? new Date().toISOString() : String(value);
  if (!/^\d{4}-\d\d-\d\dT/.test(text)) return text;
  const date = new Date(text);
  if (isNaN(date)) return text;
  const opts = { dateStyle: 'medium', timeStyle: 'short' };
  try { return date.toLocaleString('en-US', { ...opts, timeZone: timeZone || 'Asia/Karachi' }); }
  catch { return date.toLocaleString('en-US', { ...opts, timeZone: 'Asia/Karachi' }); }
}

function mhjDetectDevice() {
  const ua = String(root.navigator?.userAgent || '');
  let os = 'Unknown device';
  if (/iPhone/i.test(ua)) os = 'iPhone';
  else if (/iPad/i.test(ua)) os = 'iPad';
  else if (/Android/i.test(ua)) os = 'Android phone';
  else if (/Windows NT/i.test(ua)) os = 'Windows computer';
  else if (/Macintosh|Mac OS X/i.test(ua)) os = 'Mac';
  else if (/Linux/i.test(ua)) os = 'Linux computer';
  let browser = 'browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/OPR\/|Opera/i.test(ua)) browser = 'Opera';
  else if (/SamsungBrowser/i.test(ua)) browser = 'Samsung Internet';
  else if (/Firefox\/|FxiOS/i.test(ua)) browser = 'Firefox';
  else if (/Chrome\/|CriOS/i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua)) browser = 'Safari';
  return `${os} (${browser})`;
}

function mhjGlucoseText(value, unit) {
  const mg = root.MHJHealth.toMgDl(value, unit);
  return mg === null ? '--' : `${Math.round(mg)} mg/dL (${(mg / 18).toFixed(1)} mmol/L)`;
}

/* One line for each value that was measured, with its group in words and colour. */
function mhjReadingRows(reading) {
  const H = root.MHJHealth, rows = [];
  const add = (label, value, status) => rows.push(`<tr><td>${label}</td><td style="text-align:right;"><strong>${mhjEscape(value)}</strong><br><span style="color:${H.textColor(status)};font-weight:bold;">${mhjEscape(status.label)}</span></td></tr>`);
  const notes = [];
  const bp = H.bpStatus(reading.sys, reading.dia);
  if (bp.key !== 'none') { add('Blood pressure', `${Number(reading.sys)}/${Number(reading.dia)} mmHg`, bp); if (bp.advice) notes.push(bp.advice); }
  const pulse = H.pulseStatus(reading.pulse);
  if (pulse.key !== 'none') { add('Pulse', `${Number(reading.pulse)} BPM`, pulse); if (pulse.advice) notes.push(pulse.advice); }
  const glucose = H.glucoseStatus(reading.glucoseValue, reading.glucoseCategory, reading.glucoseUnit);
  if (glucose.key !== 'none') { add(`Blood glucose<br><span style="color:#5B6678;">${H.GLUCOSE_LABELS[reading.glucoseCategory]}</span>`, mhjGlucoseText(reading.glucoseValue, reading.glucoseUnit), glucose); if (glucose.advice) notes.push(glucose.advice); }
  if (!rows.length) return '<p>No values were entered.</p>';
  return `<table class="rows" role="presentation">${rows.join('')}</table>${notes.map(n => `<p>${mhjEscape(n)}</p>`).join('')}`;
}

function mhjBuildChangesDetailed(oldProfile, newProfile) {
  if (!oldProfile || !newProfile) return '';
  const fields = [['name', 'Full name'], ['email', 'Primary email'], ['recoveryEmail', 'Recovery email'], ['phone', 'Phone'], ['dob', 'Date of birth'], ['gender', 'Gender'], ['address', 'Address'], ['bloodGroup', 'Blood group'], ['emergencyContact', 'Emergency contact'], ['relation', 'Emergency contact relationship'], ['notes', 'Notes'], ['photo', 'Profile photo']];
  const lines = [];
  for (const [key, label] of fields) {
    const before = String(oldProfile[key] ?? '').trim(), after = String(newProfile[key] ?? '').trim();
    if (before === after) continue;
    if (key === 'photo') lines.push(`<li><strong>${label}:</strong> ${after ? 'changed' : 'removed'}</li>`);
    else if (!before) lines.push(`<li><strong>${label}:</strong> added &ldquo;${mhjEscape(after)}&rdquo;</li>`);
    else if (!after) lines.push(`<li><strong>${label}:</strong> removed (was &ldquo;${mhjEscape(before)}&rdquo;)</li>`);
    else lines.push(`<li><strong>${label}:</strong> &ldquo;${mhjEscape(before)}&rdquo; &rarr; &ldquo;${mhjEscape(after)}&rdquo;</li>`);
  }
  return lines.length ? `<ul>${lines.join('')}</ul>` : '';
}

function mhjSummaryRows(s) {
  const row = (label, value, sub) => `<tr><td>${label}</td><td style="text-align:right;"><strong>${mhjEscape(value)}</strong>${sub ? `<br><span style="color:#5B6678;">${mhjEscape(sub)}</span>` : ''}</td></tr>`;
  const has = v => v !== undefined && v !== null && v !== '' && !/^--/.test(String(v));
  const rows = [];
  if (has(s.bpAvg)) rows.push(row('Blood pressure, average', `${s.bpAvg} mmHg`, `${s.bpClass}. Highest ${s.bpHigh}, lowest ${s.bpLow}`));
  if (has(s.pulseAvg)) rows.push(row('Pulse, average', `${s.pulseAvg} BPM`, `${s.pulseClass}. Highest ${s.pulseHigh}, lowest ${s.pulseLow}`));
  for (const [key, label] of [['fasting', 'Fasting'], ['preMeal', 'Pre Meal'], ['postMeal', 'Post Meal'], ['bedtime', 'Bedtime'], ['random', 'Random']]) {
    if (has(s[key + 'Avg'])) rows.push(row(`Glucose, ${label}`, s[key + 'Avg'], s[key + 'Class']));
  }
  rows.push(row('Readings recorded', s.totalReadings ?? 0, s.daysRecorded || ''));
  return `<table class="rows" role="presentation">${rows.join('')}</table>`;
}

const mhjList = items => `<ul>${(items || []).slice(0, 12).map(i => `<li>${mhjEscape(i)}</li>`).join('')}</ul>`;

/* Values used when a value is missing. */
const DEFAULTS = {
  otp: '', device: 'Unknown device', loginMethod: 'Password', action: 'Account recovery',
  alert: 'Several wrong attempts were made.', attempts: 5, oldEmail: '--', newEmail: '--', readingsCount: 0,
  remaining: 0, error: 'Unknown error', backupChoice: 'Not specified', backupInterval: 'Daily', oldInterval: '--', newInterval: '--',
  exportType: 'Export', logRange: 'All time', logTypes: 'All logs', driveEmail: '--', savedTo: 'your device',
  recordTitle: '--', recordSize: '--', periodLabel: 'Daily', importedName: '--', importedEmail: '--',
  importedRecoveryEmail: '--', importedPhone: '--', avatarImported: 'No', settingsImported: 'No', backupVersion: '--', backupExportedAt: '--',
  reminderTitle: 'Time to record a reading'
};
const DATE_KEYS = ['timestamp', 'readingTimestamp', 'recordUploadedAt', 'recordRemovedAt', 'backupExportedAt'];

/* -----------------------------------------------------------------
   renderEmailTemplate(name, user, data)
   data.tz is the person's time zone. Unknown keys are ignored.
   ----------------------------------------------------------------- */
function renderEmailTemplate(templateName, userData, extraData) {
  const title = Object.prototype.hasOwnProperty.call(EMAIL_TEMPLATES, templateName) ? EMAIL_TEMPLATES[templateName] : null;
  const body = title && EMAIL_BODIES[templateName];
  if (!title || !body) throw new Error(`Unknown email template: ${templateName}`);

  const user = userData || {}, data = extraData || {};
  const values = { ...DEFAULTS };
  for (const key of Object.keys(DEFAULTS)) if (data[key] !== undefined && data[key] !== null && data[key] !== '') values[key] = data[key];
  values.name = user.name || 'there';
  values.email = data.email || user.email || '';
  for (const key of DATE_KEYS) {
    if (key === 'backupExportedAt' && !data[key]) continue;
    values[key] = mhjFormatWhen(data[key], data.tz);
  }
  if (data.reading && typeof data.reading === 'object') values.readingTimestamp = mhjFormatWhen(data.reading.timestamp, data.tz);

  values.deletedWhat = Number(data.readingsCount) > 1 && templateName === 'READING_DELETED' && !data.sample ? `${Number(data.readingsCount)} readings were` : `The reading from ${values.readingTimestamp} was`;

  const safeHtml = {
    readingRows: () => mhjReadingRows(data.reading || {}),
    changesDetailed: () => mhjBuildChangesDetailed(data.oldProfile, data.newProfile) || '<p>No details available.</p>',
    summaryRows: () => mhjSummaryRows(data),
    reminderItems: () => mhjList(data.reminderItems)
  };
  const resolvedBody = body.replace(/\{\{([a-zA-Z]+)\}\}/g, (_, key) =>
    safeHtml[key] ? safeHtml[key]() : mhjEscape(String(values[key] ?? '').slice(0, 600)));

  /* Short plain sentence for the bell and the phone: the first line after the greeting. */
  let summary;
  if (EMAIL_CODES.includes(templateName)) summary = 'We sent a one-time code to your email. It works for 15 minutes.';
  else {
    const paragraphs = resolvedBody.match(/<p>[\s\S]*?<\/p>/g) || [];
    summary = (paragraphs[1] || '').replace(/<br>/g, ' ').replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot|#39|ldquo|rdquo|rarr);/g, (m, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", ldquo: '“', rdquo: '”', rarr: '→' }[k])).trim();
  }

  const subject = `My Health Journal — ${templateName === 'READING_REMINDER' && data.reminderTitle ? String(data.reminderTitle).replace(/[\r\n]+/g, ' ').slice(0, 80) : title}`;
  const htmlBody = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${mhjEscape(title)}</title>
  <style>${MHJ_EMAIL_STYLE}</style>
</head>
<body>
  <div class="container">
    ${mhjEmailHeader()}
    ${resolvedBody}
    ${MHJ_EMAIL_CLOSING}
    ${mhjEmailFooter(new Date().getFullYear())}
  </div>
</body>
</html>`;
  return { subject, title: subject.replace('My Health Journal — ', ''), summary: summary.slice(0, 300), htmlBody };
}

/* Sample values for previews and test emails. Never a real person's data. */
function mhjSampleData(templateName) {
  const now = new Date().toISOString();
  return {
    otp: '123456', device: 'Android phone (Chrome)', loginMethod: 'PIN', action: 'Password reset',
    oldEmail: 'old@example.com', newEmail: 'new@example.com', readingsCount: 12, sample: true, error: 'No internet connection',
    backupChoice: 'Downloaded a backup', backupInterval: 'Every 7 Days', oldInterval: 'Daily', newInterval: 'Every 7 Days',
    exportType: 'PDF Report', logRange: 'Last 30 days', driveEmail: 'you@example.com', savedTo: 'your device and your Google Drive',
    recordTitle: 'Blood test.pdf', recordSize: '240 KB', importedName: 'Sample Person', importedEmail: 'sample@example.com', importedPhone: '03XX-XXXXXXX',
    settingsImported: 'Yes', backupVersion: '1.0.0', backupExportedAt: now, timestamp: now,
    alert: templateName === 'SUSPICIOUS_ACTIVITY' ? 'A wrong password was entered 5 times.' : 'A wrong PIN was entered 5 times.',
    reading: { sys: 128, dia: 78, pulse: 72, glucoseValue: 96, glucoseCategory: 'fasting', glucoseUnit: 'mg/dL', timestamp: now },
    oldProfile: { phone: '0300-0000000' }, newProfile: { phone: '0311-1111111' },
    reminderTitle: 'Morning Reminder', reminderItems: ['Blood pressure', 'Pulse', 'Fasting glucose'],
    bpAvg: '124/78', bpHigh: '131/84', bpLow: '118/74', bpClass: 'Elevated', pulseAvg: 72, pulseHigh: 80, pulseLow: 66, pulseClass: 'Normal',
    fastingAvg: '96 mg/dL', fastingClass: 'Normal', totalReadings: 12, daysRecorded: 'You recorded on 6 of 7 days'
  };
}

/* -----------------------------------------------------------------
   sendEmailTemplate(name, user, data) — app only.
   The Worker writes the email, sends it, and puts it in the bell.
   ----------------------------------------------------------------- */
async function sendEmailTemplate(templateName, userData, extraData) {
  const user = userData || root.MHJ_USER?.() || {};
  try {
    if (typeof root.mhjApi !== 'function') return false;
    const result = await root.mhjApi('event', {
      templateName,
      user: { name: user.name || '', email: user.email || '' },
      data: { timestamp: new Date().toISOString(), device: mhjDetectDevice(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone, ...extraData }
    });
    return !!result?.success;
  } catch (e) {
    console.error(`Email ${templateName}:`, e?.message || e);
    // The Worker could not be reached, so it could not write the bell entry. Do it here.
    root.mhjAddNotification?.(EMAIL_TEMPLATES[templateName] || 'Notification', 'The email for this could not be sent.', templateName);
    return false;
  }
}

Object.assign(root, {
  EMAIL_TEMPLATES, EMAIL_TRIGGERS, EMAIL_GROUPS, EMAIL_NOT_IN_USE, EMAIL_CODES,
  renderEmailTemplate, sendEmailTemplate, mhjSampleData, mhjDetectDevice, mhjEscape, mhjFormatWhen
});
})(globalThis);
