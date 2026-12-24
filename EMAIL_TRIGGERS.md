# Emails and their triggers

Made from `email-templates.js`. In the app: About, Emails We Send.

## A. Sign-Up and Codes

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 1 | OTP Verification | You sign up, or you check an email address. | Security | `OTP_VERIFICATION` |
| 2 | Welcome | Your new account is ready. | Routine | `WELCOME` |
| 3 | Forgot Password OTP | You tap Forgot password and ask for a code. | Security | `FORGOT_PASSWORD_OTP` |
| 4 | Forgot PIN OTP | You tap Forgot PIN and ask for a code. | Security | `FORGOT_PIN_OTP` |
| 5 | Password Reset Requested | A password code was sent. | Security | `PSWD_RESET_REQUEST` |
| 6 | PIN Reset Requested | A PIN code was sent. | Security | `PIN_RESET_REQUEST` |

## B. Email Addresses and Backup Code

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 7 | Primary Email Changed | You confirmed a new primary email. | Security | `PRIMARY_EMAIL_CHANGED` |
| 8 | Primary Email Verified | You entered the code for your primary email. | Routine | `PRIMARY_EMAIL_VERIFIED` |
| 9 | Recovery Email Added | You add a recovery email. | Security | `RECOVERY_EMAIL_ADDED` |
| 10 | Recovery Email Changed | You changed the recovery email. | Security | `RECOVERY_EMAIL_CHANGED` |
| 11 | Recovery Email Removed | You remove the recovery email. | Security | `RECOVERY_EMAIL_REMOVED` |
| 12 | Recovery Email Verified | You entered the code for your recovery email. | Routine | `RECOVERY_EMAIL_VERIFIED` |
| 13 | First Backup Code Made | You make your first backup code. | Security | `FIRST_BACKUP_CODE` |
| 14 | New Backup Code Made | You made a new backup code and replaced the old one. | Security | `BACKUP_CODES_GENERATED` |
| 15 | Backup Code Used | Your backup code was used. | Security | `BACKUP_CODES_USED` |
| 16 | No Backup Code Left | No unused backup code is left. | Security | `BACKUP_CODES_REMAINING` |
| 17 | Account Recovered | You got back in with a backup code. | Security | `ACCOUNT_RECOVERED` |

## C. Login, PIN and Security

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 18 | Login Alert | You log in with your password. | Security | `LOGIN_ALERT` |
| 19 | Logged Out | You tap Log Out. | Routine | `LOGOUT` |
| 20 | New Device Used | You log in on a device or browser for the first time. | Security | `DEVICE_ADDED` |
| 21 | Password Changed | Your password was changed. | Security | `PASSWORD_CHANGE_CONFIRMATION` |
| 22 | PIN Set | You set a PIN for the first time. | Security | `PIN_SET` |
| 23 | PIN Changed | Your PIN was changed. | Security | `PIN_CHANGE_CONFIRMATION` |
| 24 | PIN Turned On Again | You turn the PIN on again. | Routine | `PIN_ENABLED_TOGGLE_TURNED_ON` |
| 25 | PIN Removed | You turn the PIN off. | Security | `PIN_DISABLED_TOGGLE_TURNED_OFF` |
| 26 | Fingerprint Turned On | You turn on opening the app with your fingerprint. | Security | `FINGERPRINT_ON` |
| 27 | Fingerprint Turned Off | You turn off opening the app with your fingerprint. | Security | `FINGERPRINT_OFF` |
| 28 | Suspicious Activity | A wrong password, code or backup code was entered 5 times. | Security | `SUSPICIOUS_ACTIVITY` |
| 29 | Security Alert | A wrong PIN was entered 5 times. | Security | `SECURITY_ALERT` |
| 30 | 2FA Enable | Not in use yet. Two-step login is not in the app. | Security | `TWO_FA_ENABLE` |
| 31 | 2FA Disable | Not in use yet. Two-step login is not in the app. | Security | `TWO_FA_DISABLE` |
| 32 | Security Key Added | Not in use yet. Security keys are not in the app. | Security | `SECURITY_KEY_ADDED` |

## D. Profile Details

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 33 | Name Changed | You change your name. | Routine | `NAME_CHANGED` |
| 34 | Phone Number Added | You add your phone number. | Routine | `PHONE_ADDED` |
| 35 | Phone Number Changed | You change your phone number. | Routine | `PHONE_CHANGED` |
| 36 | Phone Number Removed | You remove your phone number. | Routine | `PHONE_REMOVED` |
| 37 | Profile Photo Added | You add your profile photo. | Routine | `PHOTO_ADDED` |
| 38 | Profile Photo Changed | You change your profile photo. | Routine | `PHOTO_CHANGED` |
| 39 | Profile Photo Removed | You remove your profile photo. | Routine | `PHOTO_REMOVED` |
| 40 | Date of Birth Added | You add your date of birth. | Routine | `BIRTH_DATE_ADDED` |
| 41 | Date of Birth Changed | You change your date of birth. | Routine | `BIRTH_DATE_CHANGED` |
| 42 | Date of Birth Removed | You remove your date of birth. | Routine | `BIRTH_DATE_REMOVED` |
| 43 | Gender Added | You add your gender. | Routine | `GENDER_ADDED` |
| 44 | Gender Changed | You change your gender. | Routine | `GENDER_CHANGED` |
| 45 | Address Added | You add your address. | Routine | `ADDRESS_ADDED` |
| 46 | Address Changed | You change your address. | Routine | `ADDRESS_CHANGED` |
| 47 | Address Removed | You remove your address. | Routine | `ADDRESS_REMOVED` |
| 48 | Emergency Contact Added | You add your emergency contact. | Routine | `EMERGENCY_CONTACT_ADDED` |
| 49 | Emergency Contact Changed | You change your emergency contact. | Routine | `EMERGENCY_CONTACT_CHANGED` |
| 50 | Emergency Contact Removed | You remove your emergency contact. | Routine | `EMERGENCY_CONTACT_REMOVED` |
| 51 | Blood Group Added | You add your blood group. | Routine | `BLOOD_GROUP_ADDED` |
| 52 | Blood Group Changed | You change your blood group. | Routine | `BLOOD_GROUP_CHANGED` |
| 53 | Blood Group Removed | You remove your blood group. | Routine | `BLOOD_GROUP_REMOVED` |
| 54 | Health Notes Added | You add your health notes. | Routine | `HEALTH_NOTES_ADDED` |
| 55 | Health Notes Changed | You change your health notes. | Routine | `HEALTH_NOTES_CHANGED` |
| 56 | Health Notes Removed | You remove your health notes. | Routine | `HEALTH_NOTES_REMOVED` |
| 57 | Profile Updated | You change several profile details at once. The title and the email name each one. | Routine | `PROFILE_UPDATED` |

## E. Readings

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 58 | First Reading Recorded | You save your very first reading. | Routine | `FIRST_READING` |
| 59 | BP Reading Recorded | You save a blood pressure reading. | Routine | `BP_READING_CREATED` |
| 60 | BP Reading Changed | You change a blood pressure reading. | Routine | `BP_READING_UPDATED` |
| 61 | BP Reading Deleted | You delete a blood pressure reading. | Routine | `BP_READING_DELETED` |
| 62 | Glucose Reading Recorded | You save a blood glucose reading. | Routine | `GLUCOSE_READING_CREATED` |
| 63 | Glucose Reading Changed | You change a blood glucose reading. | Routine | `GLUCOSE_READING_UPDATED` |
| 64 | Glucose Reading Deleted | You delete a blood glucose reading. | Routine | `GLUCOSE_READING_DELETED` |
| 65 | Pulse Reading Recorded | You save a pulse reading. | Routine | `PULSE_READING_CREATED` |
| 66 | Pulse Reading Changed | You change a pulse reading. | Routine | `PULSE_READING_UPDATED` |
| 67 | Pulse Reading Deleted | You delete a pulse reading. | Routine | `PULSE_READING_DELETED` |
| 68 | Reading Recorded | You save a reading with BP and glucose together. | Routine | `READING_CREATED` |
| 69 | Reading Changed | You change a reading with BP and glucose together. | Routine | `READING_UPDATED` |
| 70 | Reading Deleted | You delete a reading with BP and glucose together. | Routine | `READING_DELETED` |
| 71 | Several Readings Deleted | You delete several readings at once. The title says how many. | Routine | `READINGS_DELETED` |
| 72 | Reading Reminder | Between 8 AM and 10 PM Pakistan time, when a reading is missing. Only if reminders are on. | Routine | `READING_REMINDER` |
| 73 | Saved Readings Uploaded | Readings saved without internet reach your account. | Routine | `DATA_SYNC_COMPLETE` |

## F. Backup and Google Drive

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 74 | Google Drive Connected | You connect your Google Drive. | Routine | `GOOGLE_DRIVE_CONNECTED` |
| 75 | Google Drive Account Changed | You connect a different Google Drive account. | Routine | `GOOGLE_DRIVE_ACCOUNT_CHANGED` |
| 76 | Google Drive Disconnected | You disconnect your Google Drive. | Routine | `GOOGLE_DRIVE_DISCONNECTED` |
| 77 | Backup Saved to Google Drive | You back up to Google Drive. | Routine | `FULL_DATA_BACKUP_CONFIRMATION` |
| 78 | Backup Failed | A backup did not finish. | Security | `BACKUP_FAILED` |
| 79 | Automatic Backup On | You turn automatic backup on. | Routine | `AUTO_BACKUP_ENABLED` |
| 80 | Automatic Backup Off | You turn automatic backup off. | Routine | `AUTO_BACKUP_DISABLED` |
| 81 | Automatic Backup Finished | An automatic backup finished. | Routine | `AUTO_BACKUP_COMPLETED` |
| 82 | Automatic Backup Schedule Changed | You change how often the automatic backup runs. | Routine | `AUTO_BACKUP_SCHEDULE_CHANGED` |

## G. Files and Medical Records

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 83 | PDF Report Ready | You make a PDF report. | Routine | `PDF_READY` |
| 84 | CSV File Ready | You make a CSV file. | Routine | `CSV_READY` |
| 85 | Backup File Ready | You make a backup file. | Routine | `BACKUP_FILE_READY` |
| 86 | File Ready | An older version of the app made a file. | Routine | `DATA_EXPORT_READY` |
| 87 | Activity Log Downloaded | You download the activity log. | Routine | `CHANGE_LOGS_DOWNLOADED` |
| 88 | Email Log Downloaded | You download the email log. | Routine | `EMAIL_LOGS_DOWNLOADED` |
| 89 | Backup File Imported | You import a backup file. | Routine | `DATA_IMPORTED` |
| 90 | First Medical Record Added | You add your first medical record. | Routine | `FIRST_MEDICAL_RECORD_ADDED` |
| 91 | Medical Record Added | You add a medical record. | Routine | `MEDICAL_RECORD_ADDED` |
| 92 | Medical Record Removed | You remove a medical record. | Routine | `MEDICAL_RECORD_REMOVED` |

## H. Summaries

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 93 | Daily Summary | Every day at 10 PM Pakistan time, if you recorded that day and it is on. | Routine | `DAILY_SUMMARY` |
| 94 | Weekly Summary | Every Monday at 12 noon Pakistan time, if it is on. | Routine | `WEEKLY_SUMMARY` |
| 95 | Fortnightly Summary | Every second Monday at 12 noon Pakistan time, if it is on. | Routine | `FORTNIGHTLY_SUMMARY` |
| 96 | Monthly Summary | On the 1st of the month at 12 noon Pakistan time, if it is on. | Routine | `MONTHLY_SUMMARY` |

## I. Account and Data

| # | Email | Trigger | Type | Code |
| --- | --- | --- | --- | --- |
| 97 | Account Deletion Requested | You confirm that you want to delete your account. | Security | `ACCOUNT_DELETION_REQUEST` |
| 98 | Account Deleted | Your account was deleted. | Security | `ACCOUNT_DELETED_CONFIRMATION` |
| 99 | Data Removed from This Phone | You remove your account from this device. | Routine | `LOCAL_DATA_CLEARED` |
| 100 | All Readings Deleted | You delete all readings but keep the account. | Routine | `JOURNAL_CLEARED` |
| 101 | Administrator Notification | Administrator only: an account was made or deleted, or a journal was cleared. | Routine | `DEVELOPER_NOTIFICATION` |
