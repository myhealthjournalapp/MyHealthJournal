# Emails and their triggers

Made from `email-templates.js`. In the app: About, Emails we send.

## Sign-up and codes

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 1 | OTP Verification | You sign up, or you check an email address. | Security | `OTP_VERIFICATION` |
| 2 | Welcome | Your new account is ready. | Routine | `WELCOME` |
| 3 | Forgot Password OTP | You tap Forgot password and ask for a code. | Security | `FORGOT_PASSWORD_OTP` |
| 4 | Forgot PIN OTP | You tap Forgot PIN and ask for a code. | Security | `FORGOT_PIN_OTP` |
| 5 | Password Reset Requested | A password code was sent. | Security | `PSWD_RESET_REQUEST` |
| 6 | PIN Reset Requested | A PIN code was sent. | Security | `PIN_RESET_REQUEST` |
| 7 | Password Change Confirmation | Your password was changed. | Security | `PASSWORD_CHANGE_CONFIRMATION` |
| 8 | PIN Change Confirmation | Your PIN was changed. | Security | `PIN_CHANGE_CONFIRMATION` |

## Email address

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 9 | Primary Email Changed | You confirmed a new primary email. | Security | `PRIMARY_EMAIL_CHANGED` |
| 10 | Recovery Email Changed | You changed the recovery email. | Security | `RECOVERY_EMAIL_CHANGED` |
| 11 | Primary Email Verified | You entered the code for your primary email. | Routine | `PRIMARY_EMAIL_VERIFIED` |
| 12 | Recovery Email Verified | You entered the code for your recovery email. | Routine | `RECOVERY_EMAIL_VERIFIED` |

## Backup code

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 13 | Backup Codes Generated | You made a new backup code. | Security | `BACKUP_CODES_GENERATED` |
| 14 | Backup Codes Used | Your backup code was used. | Security | `BACKUP_CODES_USED` |
| 15 | Backup Codes Remaining | No unused backup code is left. | Security | `BACKUP_CODES_REMAINING` |
| 16 | Account Recovered | You got back in with a backup code. | Security | `ACCOUNT_RECOVERED` |

## Login and security

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 17 | Login Alert | You log in with your password. | Security | `LOGIN_ALERT` |
| 18 | Logged Out | You tap Log out. | Routine | `LOGOUT` |
| 19 | Device Added | You log in on a device or browser for the first time. | Security | `DEVICE_ADDED` |
| 20 | Suspicious Activity | A wrong password, code or backup code was entered 5 times. | Security | `SUSPICIOUS_ACTIVITY` |
| 21 | Security Alert | A wrong PIN was entered 5 times. | Security | `SECURITY_ALERT` |
| 22 | PIN Enabled | You turn the PIN on. | Routine | `PIN_ENABLED_TOGGLE_TURNED_ON` |
| 23 | PIN Disabled | You turn the PIN off. | Security | `PIN_DISABLED_TOGGLE_TURNED_OFF` |
| 24 | 2FA Enable | Not in use yet. Two-step login is not in the app. | Security | `TWO_FA_ENABLE` |
| 25 | 2FA Disable | Not in use yet. Two-step login is not in the app. | Security | `TWO_FA_DISABLE` |
| 26 | Security Key Added | Not in use yet. Security keys are not in the app. | Security | `SECURITY_KEY_ADDED` |

## Profile and readings

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 27 | Profile Updated | You save a change in your profile. | Routine | `PROFILE_UPDATED` |
| 28 | Reading Created | You save a reading. | Routine | `READING_CREATED` |
| 29 | Reading Updated | You change a reading. | Routine | `READING_UPDATED` |
| 30 | Reading Deleted | You delete a reading. | Routine | `READING_DELETED` |
| 31 | Reading Reminder | Between 8 AM and 10 PM Pakistan time, when a reading is missing. Only if reminders are on. | Routine | `READING_REMINDER` |
| 32 | Data Sync Complete | Readings saved without internet reach your account. | Routine | `DATA_SYNC_COMPLETE` |

## Backup

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 33 | Full Data Backup Confirmation | You back up to Google Drive. | Routine | `FULL_DATA_BACKUP_CONFIRMATION` |
| 34 | Backup Failed | A backup did not finish. | Security | `BACKUP_FAILED` |
| 35 | Auto Backup Enabled | You turn automatic backup on. | Routine | `AUTO_BACKUP_ENABLED` |
| 36 | Auto Backup Disabled | You turn automatic backup off. | Routine | `AUTO_BACKUP_DISABLED` |
| 37 | Auto Backup Completed | An automatic backup finished. | Routine | `AUTO_BACKUP_COMPLETED` |
| 38 | Auto Backup Schedule Changed | You change how often the automatic backup runs. | Routine | `AUTO_BACKUP_SCHEDULE_CHANGED` |
| 39 | Google Drive Connected | You connect your Google Drive. | Routine | `GOOGLE_DRIVE_CONNECTED` |

## Files

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 40 | Data Export Ready | You make a PDF, CSV or backup file. | Routine | `DATA_EXPORT_READY` |
| 41 | Change Logs Downloaded | You download the activity log. | Routine | `CHANGE_LOGS_DOWNLOADED` |
| 42 | Email Logs Downloaded | You download the email log. | Routine | `EMAIL_LOGS_DOWNLOADED` |
| 43 | Data Imported | You import a backup file. | Routine | `DATA_IMPORTED` |
| 44 | Medical Record Added | You add a medical record. | Routine | `MEDICAL_RECORD_ADDED` |
| 45 | Medical Record Removed | You remove a medical record. | Routine | `MEDICAL_RECORD_REMOVED` |

## Summaries

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 46 | Daily Summary | Every day at 10 PM Pakistan time, if you recorded that day and it is on. | Routine | `DAILY_SUMMARY` |
| 47 | Weekly Summary | Every Monday at 12 noon Pakistan time, if it is on. | Routine | `WEEKLY_SUMMARY` |
| 48 | Fortnightly Summary | Every second Monday at 12 noon Pakistan time, if it is on. | Routine | `FORTNIGHTLY_SUMMARY` |
| 49 | Monthly Summary | On the 1st of the month at 12 noon Pakistan time, if it is on. | Routine | `MONTHLY_SUMMARY` |

## Account and data

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 50 | Account Deletion Requested | You confirm that you want to delete your account. | Security | `ACCOUNT_DELETION_REQUEST` |
| 51 | Account Deleted Confirmation | Your account was deleted. | Security | `ACCOUNT_DELETED_CONFIRMATION` |
| 52 | Local Data Cleared | You remove your account from this device. | Routine | `LOCAL_DATA_CLEARED` |
| 53 | Journal Cleared | You delete all readings but keep the account. | Routine | `JOURNAL_CLEARED` |
| 54 | Administrator Notification | Administrator only: an account was made or deleted, or a journal was cleared. | Routine | `DEVELOPER_NOTIFICATION` |
