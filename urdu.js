/* =================================================================
   My Health Journal: English and Urdu.
   The app is written in English. When Urdu is chosen, every known text on the screen is replaced here.
   Saved data, emails and PDF reports stay in English, so doctors and old readings are not affected.
   ================================================================= */
'use strict';

(() => {
  const urdu = localStorage.getItem('mhj:lang') === 'ur';

  document.addEventListener('click', e => {
    const lang = e.target.closest('[data-lang]')?.dataset.lang;
    if (!lang || (lang === 'ur') === urdu) return;
    localStorage.setItem('mhj:lang', lang);
    location.reload();
  });
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String((b.dataset.lang === 'ur') === urdu));
  if (!urdu) return;

  document.documentElement.lang = 'ur';
  document.documentElement.dir = 'rtl';
  const font = document.createElement('link');
  font.rel = 'stylesheet';
  font.href = 'https://fonts.googleapis.com/css2?family=Noto+Sans+Arabic:wght@400;500;600;700;800&display=swap';
  document.head.append(font);

  const T = {
    // Login, lock and account
    'Log, Track &': 'لکھیں، نظر رکھیں اور', 'Live Well!': 'صحت مند رہیں!', 'Developed & Maintained by': 'تیاری اور دیکھ بھال:',
    'Welcome': 'خوش آمدید', 'Welcome Back': 'دوبارہ خوش آمدید', 'Login': 'لاگ اِن', 'PIN': 'پن', 'Fingerprint': 'فنگر پرنٹ',
    'Readings shown are examples.': 'یہ ریڈنگز صرف مثال ہیں۔', 'Register Account': 'اکاؤنٹ بنائیں', 'Switch Account': 'اکاؤنٹ بدلیں', 'Change PIN': 'پن بدلیں', 'Change Password': 'پاس ورڈ بدلیں',
    'Privacy Policy': 'پرائیویسی پالیسی', 'Terms of Service': 'استعمال کی شرائط', 'Your Login': 'آپ کا لاگ اِن', 'Full Name': 'پورا نام',
    'Primary Email': 'بنیادی ای میل', 'We send a code to this address.': 'ہم اس پتے پر ایک کوڈ بھیجتے ہیں۔', 'Password': 'پاس ورڈ',
    'At least 8 characters': 'کم از کم 8 حروف', 'A letter and a number': 'ایک حرف اور ایک عدد', 'About You': 'آپ کے بارے میں', 'For your reports.': 'آپ کی رپورٹوں کے لیے۔',
    'Date of Birth': 'تاریخِ پیدائش', 'Gender': 'جنس', 'Female': 'خاتون', 'Male': 'مرد', 'Phone (Optional)': 'فون (اختیاری)', 'Quick PIN': 'فوری پن',
    'The app locks after 1 hour. This PIN opens it again.': 'ایپ 1 گھنٹے بعد لاک ہو جاتی ہے۔ یہ پن اسے دوبارہ کھولتا ہے۔',
    '5-Digit PIN': '5 ہندسوں کا پن', '5-Digit PIN Again': '5 ہندسوں کا پن دوبارہ', '5 digits': '5 ہندسے', 'Recovery Email (Optional)': 'متبادل ای میل (اختیاری)',
    'Gets a copy of security emails, in case you lose your primary email.': 'سیکیورٹی ای میلز کی نقل یہاں بھی آتی ہے، اگر بنیادی ای میل آپ کے پاس نہ رہے۔',
    'Your Permission': 'آپ کی اجازت',
    'I agree that My Health Journal stores my health readings and details in my account, and that the Administrator keeps one copy of my journal in their Google Drive, replaced once a day. My medical record PDFs are copied there too.': 'مجھے منظور ہے کہ My Health Journal میری صحت کی ریڈنگز اور تفصیلات میرے اکاؤنٹ میں محفوظ کرے، اور ایڈمنسٹریٹر میرے جرنل کی ایک نقل اپنی گوگل ڈرائیو میں رکھے جو روزانہ ایک بار بدلی جاتی ہے۔ میرے میڈیکل ریکارڈ کی PDF فائلیں بھی وہاں نقل ہوتی ہیں۔',
    'I have read and accept the': 'میں نے یہ پڑھ کر قبول کیا:', 'and the': 'اور', 'Next': 'آگے',
    'We sent a 6-digit code to': 'ہم نے 6 ہندسوں کا کوڈ یہاں بھیجا ہے:', '. It works for 15 minutes.': '۔ یہ 15 منٹ تک کام کرتا ہے۔',
    'Code': 'کوڈ', 'Check Code': 'کوڈ چیک کریں', 'Send a New Code': 'نیا کوڈ بھیجیں', 'Enter Your Code': 'اپنا کوڈ لکھیں', 'Reset Password': 'پاس ورڈ دوبارہ بنائیں',
    'We send a code to your email. Then you choose a new password.': 'ہم آپ کی ای میل پر کوڈ بھیجتے ہیں۔ پھر آپ نیا پاس ورڈ چنتے ہیں۔',
    'We send a code to your email. Then you choose a new PIN.': 'ہم آپ کی ای میل پر کوڈ بھیجتے ہیں۔ پھر آپ نیا پن چنتے ہیں۔',
    'Email': 'ای میل', 'Send Code': 'کوڈ بھیجیں', 'Use My Backup Code': 'میرا بیک اپ کوڈ استعمال کریں',
    'A backup code works once. You made it in Profile → Security.': 'بیک اپ کوڈ ایک بار کام کرتا ہے۔ آپ نے یہ پروفائل ← سیکیورٹی میں بنایا تھا۔',
    'Backup Code': 'بیک اپ کوڈ', 'Check Backup Code': 'بیک اپ کوڈ چیک کریں', 'Send a Code by Email': 'ای میل سے کوڈ بھیجیں',
    'New Password': 'نیا پاس ورڈ', 'New PIN': 'نیا پن', 'New 5-Digit PIN': '5 ہندسوں کا نیا پن', 'New 5-Digit PIN Again': '5 ہندسوں کا نیا پن دوبارہ',
    'Save New Password': 'نیا پاس ورڈ محفوظ کریں', 'Save New PIN': 'نیا پن محفوظ کریں', 'Your Journal Is Ready': 'آپ کا جرنل تیار ہے', 'Record First Reading': 'پہلی ریڈنگ لکھیں', 'Go to Home': 'ہوم پر جائیں',
    'Forgot Your Credentials?': 'لاگ اِن کی معلومات بھول گئے؟', 'Forgot PIN?': 'پن بھول گئے؟', 'Sign In': 'لاگ اِن', 'Enter Your 5-Digit PIN': 'اپنا 5 ہندسوں کا پن لکھیں', 'Log Out Fully': 'مکمل لاگ آؤٹ',
    'Log Out Fully?': 'مکمل لاگ آؤٹ کریں؟', 'Your PIN and fingerprint stop working until you log in with your password.': 'جب تک آپ پاس ورڈ سے لاگ اِن نہ کریں، پن اور فنگر پرنٹ کام نہیں کریں گے۔', 'Choose this if other people use this phone.': 'اگر یہ فون اور لوگ بھی استعمال کرتے ہیں تو یہ چنیں۔',
    'Use Password': 'پاس ورڈ استعمال کریں', 'No PIN Yet': 'ابھی کوئی پن نہیں', 'PIN Needs Your Password Once': 'پن سے پہلے ایک بار پاس ورڈ چاہیے', 'Fingerprint Needs Your Password Once': 'فنگر پرنٹ سے پہلے ایک بار پاس ورڈ چاہیے',
    'Fingerprint Not Available': 'فنگر پرنٹ دستیاب نہیں', 'Fingerprint Is Off': 'فنگر پرنٹ بند ہے',
    'Fingerprint does not work in this browser or phone.': 'فنگر پرنٹ اس براؤزر یا فون میں کام نہیں کرتا۔', 'Please log in with your password.': 'براہِ کرم اپنے پاس ورڈ سے لاگ اِن کریں۔', 'Please use your PIN or password.': 'براہِ کرم اپنا پن یا پاس ورڈ استعمال کریں۔',
    'After that, your PIN opens the app again.': 'اس کے بعد آپ کا پن ایپ دوبارہ کھولے گا۔', 'After that, your fingerprint opens the app again.': 'اس کے بعد آپ کا فنگر پرنٹ ایپ دوبارہ کھولے گا۔',
    'No PIN is set on this phone yet.': 'اس فون پر ابھی پن نہیں لگایا گیا۔', 'Log in with your password, then set a PIN in Profile, Security.': 'پاس ورڈ سے لاگ اِن کریں، پھر پروفائل، سیکیورٹی میں پن لگائیں۔',
    'Fingerprint is not turned on yet.': 'فنگر پرنٹ ابھی آن نہیں ہے۔', 'Log in with your password, then turn it on in Profile, Security.': 'پاس ورڈ سے لاگ اِن کریں، پھر پروفائل، سیکیورٹی میں اسے آن کریں۔',
    'Tap an account to log in.': 'لاگ اِن کے لیے کسی اکاؤنٹ کو دبائیں۔', 'The bin removes it from this phone.': 'ٹوکری کا نشان اسے اس فون سے ہٹا دیتا ہے۔', 'Use Another Email': 'دوسری ای میل استعمال کریں', 'No email is saved on this phone.': 'اس فون پر کوئی ای میل محفوظ نہیں۔',
    'Some readings of this account are not synced yet.': 'اس اکاؤنٹ کی کچھ ریڈنگز ابھی آن لائن محفوظ نہیں ہوئیں۔', 'Log in to it once first.': 'پہلے ایک بار اس میں لاگ اِن کریں۔',
    'Remove This Email?': 'یہ ای میل ہٹائیں؟', 'The account and all synced readings stay safe online.': 'اکاؤنٹ اور آن لائن محفوظ ریڈنگز سلامت رہیں گی۔', 'The email was removed from this phone.': 'ای میل اس فون سے ہٹا دی گئی۔',
    'Please use Login.': 'براہِ کرم لاگ اِن استعمال کریں۔', 'Too many wrong PINs.': 'کئی بار غلط پن لکھا گیا۔', 'Open the app with your PIN or password once.': 'ایک بار پن یا پاس ورڈ سے ایپ کھولیں۔', 'Then turn on Fingerprint in Profile, Security.': 'پھر پروفائل، سیکیورٹی میں فنگر پرنٹ آن کریں۔',
    'Register Another Account?': 'دوسرا اکاؤنٹ بنائیں؟', 'Switch Account?': 'اکاؤنٹ بدلیں؟', 'This logs you out on this phone.': 'اس سے آپ اس فون پر لاگ آؤٹ ہو جائیں گے۔', 'Your readings stay in your account.': 'آپ کی ریڈنگز آپ کے اکاؤنٹ میں رہیں گی۔',
    'This logs you out on this phone, so you can log in with another account.': 'اس سے آپ اس فون پر لاگ آؤٹ ہو جائیں گے، تاکہ دوسرے اکاؤنٹ سے لاگ اِن کر سکیں۔', 'Continue': 'جاری رکھیں',
    'No internet connection.': 'انٹرنیٹ نہیں ہے۔', 'Try Again': 'دوبارہ کوشش کریں', 'Use Phone Keyboard': 'فون کا کی بورڈ استعمال کریں', 'Space': 'اسپیس',

    // Common buttons and words
    'Today': 'آج', 'Yesterday': 'کل', 'More': 'مزید', 'All': 'سب', 'Show More': 'مزید دکھائیں', 'Export': 'ایکسپورٹ', 'Delete': 'حذف کریں', 'Edit': 'تبدیل کریں', 'Cancel': 'منسوخ', 'OK': 'ٹھیک ہے', 'Done': 'ہو گیا', 'Undo': 'واپس لائیں', 'Remove': 'ہٹائیں', 'Close': 'بند کریں', 'Back': 'واپس', 'Copy': 'کاپی', 'Copied.': 'کاپی ہو گیا۔', 'View': 'دیکھیں', 'Download': 'ڈاؤن لوڈ', 'Open': 'کھولیں', 'Save': 'محفوظ کریں', 'Saved': 'محفوظ ہو گیا', 'Not Now': 'ابھی نہیں', 'Optional': 'اختیاری', 'Now': 'ابھی', 'Date': 'تاریخ', 'Time': 'وقت', 'Date & Time': 'تاریخ اور وقت', 'Details': 'تفصیلات', 'From': 'سے', 'To': 'تک', 'None': 'کوئی نہیں', 'Not applicable': 'لاگو نہیں', 'Custom': 'اپنی', 'Custom Dates': 'اپنی تاریخیں', 'More Dates': 'مزید تاریخیں', 'More dates': 'مزید تاریخیں', 'Show These Dates': 'یہ تاریخیں دکھائیں', 'Please choose both dates.': 'براہِ کرم دونوں تاریخیں چنیں۔', 'Checking': 'دیکھ رہے ہیں', 'Dates': 'تاریخیں', 'What to show': 'کیا دکھانا ہے', 'Everything': 'سب کچھ', 'Which Dates?': 'کون سی تاریخیں؟', 'Hide this': 'چھپائیں', 'Clear selection': 'انتخاب ختم کریں', 'Hide the keys': 'بٹن چھپائیں',
    'Home': 'ہوم', 'History': 'ہسٹری', 'Record': 'لکھیں', 'Trends': 'رجحان', 'Profile': 'پروفائل', 'Notifications': 'اطلاعات', 'Record Measurement': 'ریڈنگ لکھیں', 'Record a Reading': 'ریڈنگ لکھیں', 'Reading': 'ریڈنگ', 'Readings': 'ریڈنگز', 'Measurement': 'ریڈنگ', 'Record Another': 'ایک اور لکھیں',

    // Measurements
    'Blood Pressure': 'بلڈ پریشر', 'Blood Pressure (BP)': 'بلڈ پریشر (BP)', 'BP': 'بی پی', 'Blood Glucose': 'بلڈ گلوکوز', 'Glucose': 'گلوکوز', 'Pulse': 'نبض', 'BP + Pulse': 'بی پی + نبض', 'BP or Pulse': 'بی پی یا نبض', 'Systolic': 'سسٹولک', 'Diastolic': 'ڈائسٹولک',
    'BPM (Beats per Minute)': 'BPM (دھڑکنیں فی منٹ)', 'Fasting': 'نہار منہ', 'Pre-Meal': 'کھانے سے پہلے', 'Post-Meal': 'کھانے کے بعد', 'Bedtime': 'سوتے وقت', 'Random': 'کسی بھی وقت', 'When Did You Measure?': 'آپ نے کب چیک کیا؟', 'Glucose timing': 'گلوکوز کا وقت', 'All Timings': 'تمام اوقات', 'Unit': 'اکائی', 'What to record': 'کیا لکھنا ہے',
    'Normal': 'نارمل', 'Elevated': 'کچھ زیادہ', 'Low': 'کم', 'Target': 'ہدف', 'Target Range': 'ہدف کے اندر', 'Below Target': 'ہدف سے کم', 'Above Target': 'ہدف سے زیادہ', 'Hypotension (Low)': 'کم بلڈ پریشر', 'Stage 1 Hypertension': 'ہائی بلڈ پریشر، درجہ 1', 'Stage 2 Hypertension': 'ہائی بلڈ پریشر، درجہ 2', 'Hypertensive Crisis': 'خطرناک حد تک ہائی بلڈ پریشر',
    'Severe Bradycardia': 'نبض بہت سست', 'Low (Bradycardia)': 'نبض سست', 'Mild Tachycardia': 'نبض کچھ تیز', 'Severe Tachycardia': 'نبض بہت تیز', 'Hypoglycemia (Very Low)': 'شوگر بہت کم', 'Hypoglycemia (Low)': 'شوگر کم', 'Normoglycemia (Normal)': 'شوگر نارمل', 'Prediabetes': 'ذیابیطس سے پہلے کی حد', 'Diabetes Range': 'ذیابیطس کی حد', 'Hyperglycemia (High)': 'شوگر زیادہ',
    'Hypotension': 'کم بلڈ پریشر', 'Hypoglycemia': 'شوگر کی کمی', 'Hyperglycemia': 'شوگر کی زیادتی', 'Normoglycemia': 'متوازن شوگر', '(Low)': '(کم)', '(Very Low)': '(بہت کم)', '(High)': '(زیادہ)', '(Normal)': '(نارمل)', '(Bradycardia)': '(سست نبض)',

    // Health advice
    'What This Means': 'اس کا مطلب', 'Very Low: What to Do': 'بہت کم: کیا کریں', 'Low: What to Do': 'کم: کیا کریں', 'Very High: What to Do': 'بہت زیادہ: کیا کریں', 'High: What to Do': 'زیادہ: کیا کریں', 'Call 1122': '1122 پر کال کریں',
    'If you also have chest pain, shortness of breath, weakness, numbness, or trouble seeing or speaking, call your emergency number now (1122 in Pakistan).': 'اگر ساتھ سینے میں درد، سانس پھولنا، کمزوری، سُن ہونا، یا دیکھنے یا بولنے میں مشکل بھی ہو تو فوراً ایمرجنسی نمبر پر کال کریں (پاکستان میں 1122)۔',
    'Sit or lie down, drink some water, and stand up slowly.': 'بیٹھ یا لیٹ جائیں، تھوڑا پانی پئیں، اور آہستہ سے کھڑے ہوں۔', 'Low readings are often harmless if you feel well.': 'اگر آپ ٹھیک محسوس کر رہے ہیں تو کم ریڈنگ اکثر نقصان دہ نہیں ہوتی۔', 'Tell your doctor if you feel dizzy or very tired.': 'اگر چکر آئیں یا بہت تھکن ہو تو ڈاکٹر کو بتائیں۔',
    'If you faint, are confused, or have cold, clammy skin and fast breathing, call your emergency number now (1122 in Pakistan).': 'اگر بے ہوشی ہو، ذہن الجھا ہوا ہو، یا جلد ٹھنڈی اور پسینے والی ہو اور سانس تیز ہو تو فوراً ایمرجنسی نمبر پر کال کریں (پاکستان میں 1122)۔',
    'Slightly above normal.': 'نارمل سے تھوڑا زیادہ ہے۔', 'Keep measuring, use less salt and stay active.': 'چیک کرتے رہیں، نمک کم کریں اور متحرک رہیں۔', 'Above the normal range.': 'نارمل حد سے زیادہ ہے۔', 'Measure on several days and show the numbers to your doctor.': 'کئی دن چیک کریں اور نمبر اپنے ڈاکٹر کو دکھائیں۔', 'Talk to your doctor about this reading.': 'اس ریڈنگ کے بارے میں اپنے ڈاکٹر سے بات کریں۔',
    'Rest for a few minutes and measure again.': 'چند منٹ آرام کریں اور دوبارہ چیک کریں۔', 'If it is still this high, contact your doctor right away.': 'اگر پھر بھی اتنا ہی زیادہ ہو تو فوراً اپنے ڈاکٹر سے رابطہ کریں۔', 'Measure again.': 'دوبارہ چیک کریں۔', 'If it is still below 40, contact your doctor today.': 'اگر پھر بھی 40 سے کم ہو تو آج ہی اپنے ڈاکٹر سے رابطہ کریں۔',
    'If you feel faint, have chest pain or cannot breathe well, call your emergency number now (1122 in Pakistan).': 'اگر غشی محسوس ہو، سینے میں درد ہو یا سانس ٹھیک سے نہ آئے تو فوراً ایمرجنسی نمبر پر کال کریں (پاکستان میں 1122)۔',
    'A pulse below 60 can be normal for fit people.': 'تندرست اور ورزش کرنے والے لوگوں کی نبض 60 سے کم بھی نارمل ہو سکتی ہے۔', 'Tell your doctor if you feel dizzy, weak or faint.': 'اگر چکر، کمزوری یا غشی محسوس ہو تو ڈاکٹر کو بتائیں۔', 'Rest and measure again.': 'آرام کریں اور دوبارہ چیک کریں۔', 'If your resting pulse stays above 100, talk to your doctor.': 'اگر آرام کی حالت میں نبض 100 سے اوپر رہے تو ڈاکٹر سے بات کریں۔', 'If it stays above 120, contact your doctor.': 'اگر 120 سے اوپر رہے تو اپنے ڈاکٹر سے رابطہ کریں۔',
    'This is dangerously low.': 'یہ خطرناک حد تک کم ہے۔', 'Take fast sugar now, such as juice or glucose tablets, and check again after 15 minutes.': 'فوراً جلد اثر کرنے والی شوگر لیں، جیسے جوس یا گلوکوز کی گولیاں، اور 15 منٹ بعد دوبارہ چیک کریں۔', 'Do not drive.': 'گاڑی نہ چلائیں۔', 'If the person is confused, faints or cannot swallow, do not give food or drink.': 'اگر مریض کا ذہن الجھا ہوا ہو، بے ہوش ہو جائے یا نگل نہ سکے تو کھانے پینے کو کچھ نہ دیں۔', 'Call your emergency number now (1122 in Pakistan).': 'فوراً ایمرجنسی نمبر پر کال کریں (پاکستان میں 1122)۔',
    'Take 15 g of fast sugar, such as half a glass of juice, and check again after 15 minutes.': '15 گرام جلد اثر کرنے والی شوگر لیں، جیسے آدھا گلاس جوس، اور 15 منٹ بعد دوبارہ چیک کریں۔', 'If it is still below 70 mg/dL, do it again.': 'اگر پھر بھی 70 mg/dL سے کم ہو تو یہی دوبارہ کریں۔', 'Then eat a small meal or snack.': 'پھر تھوڑا سا کھانا یا ہلکی غذا کھائیں۔',
    'A little below your target.': 'آپ کے ہدف سے تھوڑا کم ہے۔', 'Eat your meal soon and watch for shaking or sweating.': 'جلد کھانا کھائیں اور کپکپی یا پسینے پر دھیان رکھیں۔', 'A little above your target.': 'آپ کے ہدف سے تھوڑا زیادہ ہے۔', 'Tell your doctor if it happens often.': 'اگر اکثر ایسا ہو تو ڈاکٹر کو بتائیں۔', 'One reading is not a diagnosis.': 'ایک ریڈنگ سے بیماری کی تشخیص نہیں ہوتی۔', 'Talk to your doctor if it happens often.': 'اگر اکثر ایسا ہو تو ڈاکٹر سے بات کریں۔', 'Drink water and measure again later.': 'پانی پئیں اور بعد میں دوبارہ چیک کریں۔', 'One reading is not a diagnosis, so talk to your doctor about it.': 'ایک ریڈنگ سے بیماری کی تشخیص نہیں ہوتی، اس لیے ڈاکٹر سے بات کریں۔', 'Talk to your doctor if your readings stay this high.': 'اگر ریڈنگز اتنی ہی زیادہ رہیں تو ڈاکٹر سے بات کریں۔',
    'If it stays at 300 mg/dL (16.7 mmol/L) or more, or you vomit or cannot breathe well, get emergency help (1122 in Pakistan).': 'اگر 300 mg/dL (16.7 mmol/L) یا اس سے زیادہ رہے، یا الٹی آئے یا سانس ٹھیک سے نہ آئے، تو ایمرجنسی مدد لیں (پاکستان میں 1122)۔',
    'This is information, not a diagnosis.': 'یہ صرف معلومات ہے، تشخیص نہیں۔',

    // Home
    'Good Morning': 'صبح بخیر', 'Good Afternoon': 'سہ پہر بخیر', 'Good Evening': 'شام بخیر', 'Set a PIN to open the app faster on this phone.': 'اس فون پر ایپ جلدی کھولنے کے لیے پن لگائیں۔', 'Set PIN': 'پن لگائیں', 'Your numbers appear here.': 'آپ کے نمبر یہاں نظر آئیں گے۔', 'Summary': 'خلاصہ', 'Last 7 Days': 'پچھلے 7 دن', 'Average': 'اوسط', 'Highest': 'سب سے زیادہ', 'Lowest': 'سب سے کم',
    'Morning': 'صبح', 'Afternoon': 'دوپہر', 'Evening': 'شام', '6 AM – 12 PM': 'صبح 6 سے دوپہر 12', '12 – 5 PM': 'دوپہر 12 سے شام 5', '5 PM – 6 AM': 'شام 5 سے صبح 6', 'Later': 'بعد میں', 'Pending': 'باقی ہے', 'Readings on each day.': 'ہر دن کی ریڈنگز۔', 'Measurement Score': 'پیمائش کا اسکور', 'Excellent': 'بہترین', 'Good': 'اچھا', 'Below Average': 'اوسط سے کم', 'Poor': 'کمزور', 'Very Low': 'بہت کم', 'Not Started': 'شروع نہیں ہوا',

    // History and trends
    'Choose more days above to see older readings.': 'پرانی ریڈنگز دیکھنے کے لیے اوپر زیادہ دن چنیں۔', 'No Readings recorded yet': 'ابھی کوئی ریڈنگ نہیں لکھی گئی', 'Every reading you save appears here, day by day.': 'آپ کی ہر محفوظ ریڈنگ دن کے حساب سے یہاں نظر آئے گی۔', 'See Last 7 Days': 'پچھلے 7 دن دیکھیں', 'Open this reading': 'یہ ریڈنگ کھولیں', 'Tap one to select it': 'چننے کے لیے کسی ایک کو دبائیں',
    'Delete This Reading?': 'یہ ریڈنگ حذف کریں؟', 'They are removed from your journal on every phone.': 'یہ ہر فون پر آپ کے جرنل سے ہٹا دی جائیں گی۔', 'Delete Reading': 'ریڈنگ حذف کریں', 'Keep Reading': 'رہنے دیں', 'Keep Them': 'رہنے دیں', 'The reading is back.': 'ریڈنگ واپس آ گئی۔', 'The readings are back.': 'ریڈنگز واپس آ گئیں۔', 'File Type': 'فائل کی قسم',
    'Symptoms': 'علامات', 'Position': 'جسم کی حالت', 'Arm': 'بازو', 'Medicine': 'دوا', 'Meal': 'کھانا', 'Activity': 'سرگرمی', 'Food & Drink': 'کھانا پینا', 'Note': 'نوٹ', 'Changed': 'تبدیل شدہ', 'Numbers': 'نمبر', 'Ranges': 'حدود', 'See All': 'سب دیکھیں', 'Choose another timing or more days above.': 'اوپر دوسرا وقت یا زیادہ دن چنیں۔', 'Choose more days above, or record a reading.': 'اوپر زیادہ دن چنیں، یا ریڈنگ لکھیں۔', 'Your chart appears here.': 'آپ کا چارٹ یہاں نظر آئے گا۔',

    // Record
    'Feeling Normal': 'طبیعت ٹھیک', 'Shaky': 'کپکپی', 'Sweating': 'پسینہ', 'Very Thirsty': 'بہت پیاس', 'Blurred Vision': 'دھندلا نظر آنا', 'Headache': 'سر درد', 'Dizziness': 'چکر', 'Tiredness': 'تھکن', 'Nausea': 'متلی', 'Stress': 'ذہنی دباؤ', 'Anxiety': 'گھبراہٹ', 'Other Symptom': 'کوئی اور علامت', 'What You Had': 'آپ نے کیا کھایا پیا', 'Roti': 'روٹی', 'Rice': 'چاول', 'Sweets': 'میٹھا', 'Fruit': 'پھل', 'Tea or Coffee': 'چائے یا کافی', 'Full Meal': 'پورا کھانا', 'Salty Food': 'نمکین کھانا', 'Measured': 'کب چیک کیا', 'Before Meal': 'کھانے سے پہلے', 'After Meal': 'کھانے کے بعد', 'No Meal': 'کھانا نہیں کھایا', 'Position & Arm': 'جسم کی حالت اور بازو', 'Sitting': 'بیٹھے ہوئے', 'Standing': 'کھڑے ہوئے', 'Lying Down': 'لیٹے ہوئے', 'Left': 'بایاں', 'Right': 'دایاں', 'Which Medicine': 'کون سی دوا', 'Insulin': 'انسولین', 'Tablets': 'گولیاں', 'Today’s Medicine': 'آج کی دوا', 'Taken': 'لے لی', 'Not Yet': 'ابھی نہیں', 'Missed': 'رہ گئی', 'No Medicine': 'کوئی دوا نہیں', 'Activity & Health': 'سرگرمی اور صحت', 'Activity and health': 'سرگرمی اور صحت', 'Walk': 'چہل قدمی', 'Exercise': 'ورزش', 'Sick': 'بیمار', 'Resting': 'آرام', 'Climbing Stairs': 'سیڑھیاں چڑھنا', 'Last 30 Minutes': 'پچھلے 30 منٹ', 'Last 30 minutes': 'پچھلے 30 منٹ', 'Smoking': 'سگریٹ نوشی', 'Stressful Activity': 'ذہنی دباؤ والا کام', 'Written': 'لکھا ہوا', 'Write anything you want to remember': 'جو یاد رکھنا چاہیں لکھیں',
    'Save Reading': 'ریڈنگ محفوظ کریں', 'Save Changes': 'تبدیلیاں محفوظ کریں', 'Edit Reading': 'ریڈنگ تبدیل کریں', 'Choose one.': 'ایک چنیں۔', 'Choose a date': 'تاریخ چنیں', '8 hours or more without food': '8 گھنٹے یا زیادہ بغیر کھائے', 'Just before eating': 'کھانے سے ذرا پہلے', '1 to 2 hours after eating': 'کھانے کے 1 سے 2 گھنٹے بعد', 'Before sleeping': 'سونے سے پہلے', 'Before sleep': 'سونے سے پہلے', 'Any time': 'کسی بھی وقت', 'At any other time': 'کسی اور وقت',
    'Please enter systolic and diastolic.': 'براہِ کرم سسٹولک اور ڈائسٹولک دونوں لکھیں۔', 'Please type a number above 0.': 'براہِ کرم 0 سے بڑا نمبر لکھیں۔', 'Please enter your pulse.': 'براہِ کرم اپنی نبض لکھیں۔', 'Please enter your glucose number.': 'براہِ کرم گلوکوز کا نمبر لکھیں۔', 'Please check this number.': 'براہِ کرم یہ نمبر دیکھ لیں۔', 'Please choose when you measured.': 'براہِ کرم چنیں کہ آپ نے کب چیک کیا۔', 'Please enter at least one measurement.': 'براہِ کرم کم از کم ایک ریڈنگ لکھیں۔', 'Please choose a date.': 'براہِ کرم تاریخ چنیں۔', 'This time is in the future.': 'یہ وقت ابھی آیا نہیں۔', 'Is This Right?': 'کیا یہ درست ہے؟', 'Yes, Save It': 'جی ہاں، محفوظ کریں', 'Change It': 'تبدیل کریں', 'Is the unit right?': 'کیا اکائی درست ہے؟', 'Systolic is normally higher than diastolic.': 'سسٹولک عام طور پر ڈائسٹولک سے زیادہ ہوتا ہے۔', 'Did the two numbers change places?': 'کیا دونوں نمبر الٹ گئے ہیں؟', 'This reading was deleted on another device.': 'یہ ریڈنگ کسی اور ڈیوائس پر حذف ہو چکی ہے۔', 'Reading Saved': 'ریڈنگ محفوظ ہو گئی',

    // Profile
    'Contact': 'رابطہ', 'Personal': 'ذاتی', 'Address & Emergency': 'پتہ اور ایمرجنسی', 'Health Notes': 'صحت کے نوٹس', 'Recovery Email': 'متبادل ای میل', 'Phone': 'فون', 'Age': 'عمر', 'Address': 'پتہ', 'Emergency Contact': 'ایمرجنسی رابطہ', 'Relation': 'رشتہ', 'Blood Group': 'خون کا گروپ', 'Notes': 'نوٹس', 'Not Added': 'درج نہیں', 'Not Set': 'منتخب نہیں', 'User ID': 'یوزر آئی ڈی', 'User ID copied.': 'یوزر آئی ڈی کاپی ہو گئی۔', 'Verified': 'تصدیق شدہ', 'Not verified yet.': 'ابھی تصدیق نہیں ہوئی۔', 'Tap the grey sign to verify.': 'تصدیق کے لیے سرمئی نشان دبائیں۔', 'Change picture': 'تصویر بدلیں', 'Your Picture': 'آپ کی تصویر', 'Upload a Photo': 'تصویر اپ لوڈ کریں', 'Portraits': 'تیار تصویریں', 'Your Initials': 'آپ کے نام کے حروف', 'Picture changed.': 'تصویر بدل گئی۔', 'Please choose a photo.': 'براہِ کرم تصویر چنیں۔', 'This photo cannot be opened.': 'یہ تصویر نہیں کھل سکتی۔', 'Please choose another one.': 'براہِ کرم کوئی اور چنیں۔',
    'Changes are saved by themselves.': 'تبدیلیاں خود محفوظ ہو جاتی ہیں۔', 'Emergency Contact: Who Is It?': 'ایمرجنسی رابطہ: یہ کون ہیں؟', 'Emergency Contact: Phone': 'ایمرجنسی رابطہ: فون', 'Parent': 'والد یا والدہ', 'Guardian': 'سرپرست', 'Spouse': 'شوہر یا بیوی', 'Sibling': 'بھائی یا بہن', 'Child': 'بیٹا یا بیٹی', 'Other Family Member': 'خاندان کا کوئی اور فرد', 'Friend': 'دوست', 'Other': 'کوئی اور', 'Write Who It Is': 'لکھیں یہ کون ہیں', 'For example: Neighbour, Doctor, Uncle': 'مثلاً: پڑوسی، ڈاکٹر، چچا', 'Allergies, conditions, medicines': 'الرجی، بیماریاں، دوائیں', 'House/Apt./Plot 12-A, Street/Rd. 123, Landmark, Sector/Block/Locality, City, District, Province, ZIP, PK': 'مکان نمبر، گلی، قریبی مشہور جگہ، علاقہ، شہر، ضلع، صوبہ، پوسٹ کوڈ',
    'Change Primary Email': 'بنیادی ای میل بدلیں', 'Your email changes after you open it.': 'اسے کھولنے کے بعد آپ کی ای میل بدل جائے گی۔', 'Send Link': 'لنک بھیجیں', 'Your Password': 'آپ کا پاس ورڈ', 'Open the link we sent there.': 'وہاں بھیجا گیا لنک کھولیں۔',
    'Security': 'سیکیورٹی', 'PIN, Fingerprint, Password, Backup Code': 'پن، فنگر پرنٹ، پاس ورڈ، بیک اپ کوڈ', 'Emails & Reminders': 'ای میلز اور یاد دہانیاں', 'Backup & Exports': 'بیک اپ و ایکسپورٹ', 'PDF, CSV, Google Drive': 'PDF، CSV، گوگل ڈرائیو', 'Medical Records': 'میڈیکل ریکارڈ', 'Activity Log': 'سرگرمی کا ریکارڈ', 'Reading Ranges': 'ریڈنگ کی حدود', 'About': 'ایپ کے بارے میں', 'How to Use': 'استعمال کا طریقہ', 'Log Out': 'لاگ آؤٹ', 'Log Out?': 'لاگ آؤٹ کریں؟', 'Delete or Clear Data': 'ڈیٹا حذف یا صاف کریں',
    'Your PIN or password opens the app again.': 'آپ کا پن یا پاس ورڈ ایپ دوبارہ کھولے گا۔', 'Your fingerprint or password opens the app again.': 'آپ کا فنگر پرنٹ یا پاس ورڈ ایپ دوبارہ کھولے گا۔', 'You need your password to log in again.': 'دوبارہ لاگ اِن کے لیے پاس ورڈ چاہیے ہوگا۔', 'You are offline.': 'انٹرنیٹ بند ہے۔', 'Some readings are only on this phone and sync after your next login here.': 'کچھ ریڈنگز صرف اس فون پر ہیں اور یہاں اگلے لاگ اِن کے بعد آن لائن محفوظ ہوں گی۔',

    // Security
    'Open with PIN': 'پن سے کھولیں', 'Open with Fingerprint': 'فنگر پرنٹ سے کھولیں', 'On for this phone.': 'اس فون پر آن ہے۔', 'Off.': 'بند ہے۔', 'After 1 hour the app asks for your password.': '1 گھنٹے بعد ایپ پاس ورڈ مانگے گی۔', 'Your fingerprint stays in this phone.': 'آپ کا فنگر پرنٹ اسی فون میں رہتا ہے۔', 'We never see it.': 'ہم اسے کبھی نہیں دیکھتے۔', 'Current Password': 'موجودہ پاس ورڈ', 'Opens your account if you cannot get emails.': 'اگر ای میلز نہ ملیں تو یہ آپ کا اکاؤنٹ کھولتا ہے۔', 'It works once.': 'یہ ایک بار کام کرتا ہے۔', 'Make a Backup Code': 'بیک اپ کوڈ بنائیں', 'Make a New Code': 'نیا کوڈ بنائیں', 'Make a New Code?': 'نیا کوڈ بنائیں؟', 'Make Code': 'کوڈ بنائیں', 'The app locks 1 hour after your last password or PIN.': 'آخری پاس ورڈ یا پن کے 1 گھنٹے بعد ایپ لاک ہو جاتی ہے۔',
    'Your Backup Code Is Ready': 'آپ کا بیک اپ کوڈ تیار ہے', 'Your Backup Code Was Used': 'آپ کا بیک اپ کوڈ استعمال ہو چکا ہے', 'You Have No Backup Code Yet': 'ابھی آپ کا کوئی بیک اپ کوڈ نہیں', 'It cannot be shown on this phone, because it was made on another phone or in an older version.': 'یہ اس فون پر نہیں دکھایا جا سکتا، کیونکہ یہ دوسرے فون یا پرانے ورژن میں بنایا گیا تھا۔', 'Your saved copy still works.': 'آپ کی محفوظ نقل اب بھی کام کرتی ہے۔', 'Make a new one, so you can always get back in.': 'نیا بنائیں، تاکہ آپ ہمیشہ واپس آ سکیں۔', 'Your old backup code stops working.': 'آپ کا پرانا بیک اپ کوڈ کام کرنا بند کر دے گا۔', 'It opens your account if you cannot get emails.': 'اگر ای میلز نہ ملیں تو یہ آپ کا اکاؤنٹ کھولتا ہے۔', 'Your New Backup Code': 'آپ کا نیا بیک اپ کوڈ', 'Your Backup Code': 'آپ کا بیک اپ کوڈ', 'Save it somewhere outside this phone too, such as on paper.': 'اسے فون سے باہر بھی کہیں محفوظ کریں، جیسے کاغذ پر۔', 'Keep it private.': 'اسے کسی کو نہ دکھائیں۔', 'Code copied.': 'کوڈ کاپی ہو گیا۔', 'View Your Backup Code': 'اپنا بیک اپ کوڈ دیکھیں', 'Enter your password to see it.': 'دیکھنے کے لیے پاس ورڈ لکھیں۔', 'Show Code': 'کوڈ دکھائیں', 'Download Your Backup Code': 'اپنا بیک اپ کوڈ ڈاؤن لوڈ کریں', 'Enter your password to save it as a file.': 'فائل میں محفوظ کرنے کے لیے پاس ورڈ لکھیں۔', 'Backup code downloaded.': 'بیک اپ کوڈ ڈاؤن لوڈ ہو گیا۔',
    'Set a PIN': 'پن لگائیں', 'This PIN works on this phone only.': 'یہ پن صرف اس فون پر کام کرتا ہے۔', 'Save PIN': 'پن محفوظ کریں', 'Your new PIN is saved.': 'آپ کا نیا پن محفوظ ہو گیا۔', 'Your PIN is on.': 'آپ کا پن آن ہے۔', 'Turn Off the PIN?': 'پن بند کریں؟', 'After 1 hour the app will ask for your password.': '1 گھنٹے بعد ایپ پاس ورڈ مانگے گی۔', 'Turn Off': 'بند کریں', 'Fingerprint is off.': 'فنگر پرنٹ بند ہے۔', 'Enter your password once.': 'ایک بار اپنا پاس ورڈ لکھیں۔', 'Then your phone asks for your fingerprint.': 'پھر فون آپ کا فنگر پرنٹ مانگے گا۔', 'Your fingerprint now opens the app.': 'اب آپ کا فنگر پرنٹ ایپ کھولتا ہے۔', 'Your password is changed.': 'آپ کا پاس ورڈ بدل گیا۔', 'Your new password is saved.': 'آپ کا نیا پاس ورڈ محفوظ ہو گیا۔',

    // Emails, backup, records, activity
    'Reading Reminders': 'ریڈنگ کی یاد دہانی', 'An email and a notification when a reading is missing.': 'ریڈنگ رہ جائے تو ایک ای میل اور ایک اطلاع۔', 'Daily Summary': 'روزانہ کا خلاصہ', 'At 10 PM, on days you recorded.': 'رات 10 بجے، جن دنوں آپ نے ریڈنگ لکھی۔', 'Weekly Summary': 'ہفتہ وار خلاصہ', 'Every Monday.': 'ہر پیر کو۔', 'Fortnightly Summary': 'دو ہفتے کا خلاصہ', 'Every second Monday.': 'ہر دوسرے پیر کو۔', 'Monthly Summary': 'ماہانہ خلاصہ', 'On the 1st.': 'مہینے کی پہلی تاریخ کو۔', 'Times are in Pakistan time.': 'اوقات پاکستان کے وقت کے مطابق ہیں۔', 'Security emails are always sent.': 'سیکیورٹی ای میلز ہمیشہ بھیجی جاتی ہیں۔', 'Emails We Send': 'ہماری ای میلز', 'Search emails': 'ای میلز تلاش کریں', 'For example: PIN, backup, weekly': 'مثلاً: PIN, backup, weekly', 'No Email Found': 'کوئی ای میل نہیں ملی', 'Try another word.': 'کوئی اور لفظ آزمائیں۔',
    'Files': 'فائلیں', 'PDF Report': 'PDF رپورٹ', 'For your doctor': 'آپ کے ڈاکٹر کے لیے', 'CSV File': 'CSV فائل', 'For Excel or Google Sheets': 'ایکسل یا گوگل شیٹس کے لیے', 'Backup File': 'بیک اپ فائل', 'Everything, to import again later': 'سب کچھ، بعد میں واپس لانے کے لیے', 'Import a Backup File': 'بیک اپ فائل واپس لائیں', 'Make File': 'فائل بنائیں', 'Google Drive': 'گوگل ڈرائیو', 'Connect Google Drive': 'گوگل ڈرائیو جوڑیں', 'Disconnect Google Drive': 'گوگل ڈرائیو الگ کریں', 'Connected': 'جڑی ہوئی ہے', 'Not Connected': 'جڑی ہوئی نہیں', 'Back Up Now': 'ابھی بیک اپ کریں', 'Automatic Backup': 'خودکار بیک اپ', 'Runs while the app is open.': 'ایپ کھلی ہو تو چلتا ہے۔', 'Runs while the app is open and Google Drive is connected.': 'ایپ کھلی ہو اور گوگل ڈرائیو جڑی ہو تو چلتا ہے۔', 'Connect Google Drive again: Google ends the connection after 1 hour.': 'گوگل ڈرائیو دوبارہ جوڑیں: گوگل 1 گھنٹے بعد رابطہ ختم کر دیتا ہے۔', 'How Often': 'کتنی بار', 'Every Day': 'ہر روز', 'Every day': 'ہر روز', 'Every Week': 'ہر ہفتے', 'Choose the Days': 'دن خود چنیں', 'Back Up Every': 'ہر کتنے دن بعد', 'Days': 'دن', 'One day less': 'ایک دن کم', 'One day more': 'ایک دن زیادہ',
    'The Administrator’s Google Drive keeps one copy of your journal, replaced once a day, as described in the': 'ایڈمنسٹریٹر کی گوگل ڈرائیو میں آپ کے جرنل کی ایک نقل رہتی ہے جو روزانہ ایک بار بدلی جاتی ہے۔ تفصیل:',
    'Import This Backup?': 'یہ بیک اپ واپس لائیں؟', 'Your current readings stay.': 'آپ کی موجودہ ریڈنگز رہیں گی۔', 'Import': 'واپس لائیں', 'This backup has no readings.': 'اس بیک اپ میں کوئی ریڈنگ نہیں۔', 'Google Drive is disconnected.': 'گوگل ڈرائیو الگ ہو گئی۔', 'Google Drive connected.': 'گوگل ڈرائیو جڑ گئی۔', 'Record a reading first.': 'پہلے ایک ریڈنگ لکھیں۔', 'Please check the two dates.': 'براہِ کرم دونوں تاریخیں دیکھ لیں۔', 'There are no readings in these dates.': 'ان تاریخوں میں کوئی ریڈنگ نہیں۔', 'File downloaded.': 'فائل ڈاؤن لوڈ ہو گئی۔', 'Saving your backup…': 'آپ کا بیک اپ محفوظ ہو رہا ہے…', 'Backup saved to your Google Drive.': 'بیک اپ آپ کی گوگل ڈرائیو میں محفوظ ہو گیا۔', 'The backup did not finish.': 'بیک اپ مکمل نہیں ہوا۔', 'Check your internet and Google Drive, then try again.': 'انٹرنیٹ اور گوگل ڈرائیو دیکھیں، پھر دوبارہ کوشش کریں۔', 'Saved on this phone, but not in Google Drive.': 'اس فون پر محفوظ ہو گیا، مگر گوگل ڈرائیو میں نہیں۔', 'You can try again in Activity Log.': 'آپ سرگرمی کے ریکارڈ میں دوبارہ کوشش کر سکتے ہیں۔', 'Please enter a whole number from 1 to 3650.': 'براہِ کرم 1 سے 3650 تک کوئی پورا نمبر لکھیں۔',
    'Prescriptions and test reports as PDF, up to 10 MB.': 'نسخے اور ٹیسٹ رپورٹس PDF میں، 10 MB تک۔', 'They are saved in your Google Drive, with a copy in the Administrator’s Drive.': 'یہ آپ کی گوگل ڈرائیو میں محفوظ ہوتے ہیں، اور ایک نقل ایڈمنسٹریٹر کی ڈرائیو میں۔', 'Add Prescription or Test Report': 'نسخہ یا ٹیسٹ رپورٹ شامل کریں', 'No Medical Records added yet': 'ابھی کوئی میڈیکل ریکارڈ شامل نہیں', 'Add a prescription or a test report as a PDF file.': 'نسخہ یا ٹیسٹ رپورٹ PDF فائل میں شامل کریں۔', 'Please choose a PDF file.': 'براہِ کرم PDF فائل چنیں۔', 'This file is larger than 10 MB.': 'یہ فائل 10 MB سے بڑی ہے۔', 'Uploading…': 'اپ لوڈ ہو رہا ہے…', 'Medical record added.': 'میڈیکل ریکارڈ شامل ہو گیا۔', 'Removed from the list.': 'فہرست سے ہٹا دیا گیا۔', 'The file stays in Google Drive.': 'فائل گوگل ڈرائیو میں رہے گی۔',
    'Try Google Drive Again': 'گوگل ڈرائیو دوبارہ آزمائیں', 'Download Activity Log': 'سرگرمی کا ریکارڈ ڈاؤن لوڈ کریں', 'Download Email Log': 'ای میل کا ریکارڈ ڈاؤن لوڈ کریں', 'Nothing Here Yet': 'یہاں ابھی کچھ نہیں', 'Every email we send for your account is listed here.': 'آپ کے اکاؤنٹ کی ہر ای میل یہاں درج ہوتی ہے۔', 'Sent': 'بھیج دی', 'Not Sent': 'نہیں بھیجی گئی', 'Saved to Google Drive.': 'گوگل ڈرائیو میں محفوظ ہو گیا۔',
    'Remove from This Phone': 'اس فون سے ہٹائیں', 'Remove from This Phone?': 'اس فون سے ہٹائیں؟', 'Your data stays in your account.': 'آپ کا ڈیٹا آپ کے اکاؤنٹ میں رہے گا۔', 'You log in again to see it.': 'دیکھنے کے لیے دوبارہ لاگ اِن کریں۔', 'Your readings stay safe in your account.': 'آپ کی ریڈنگز آپ کے اکاؤنٹ میں محفوظ رہیں گی۔', 'You are logged out here.': 'آپ یہاں لاگ آؤٹ ہو جائیں گے۔', 'Your data was removed from this phone.': 'آپ کا ڈیٹا اس فون سے ہٹا دیا گیا۔', 'Delete All Readings': 'تمام ریڈنگز حذف کریں', 'Delete All Readings?': 'تمام ریڈنگز حذف کریں؟', 'Delete Readings': 'ریڈنگز حذف کریں', 'Keep Readings': 'ریڈنگز رہنے دیں', 'Your account stays.': 'آپ کا اکاؤنٹ رہے گا۔', 'The readings cannot be brought back.': 'ریڈنگز واپس نہیں لائی جا سکتیں۔', 'All readings were deleted.': 'تمام ریڈنگز حذف ہو گئیں۔', 'Delete Account': 'اکاؤنٹ حذف کریں', 'Keep Account': 'اکاؤنٹ رہنے دیں', 'Delete Your Account?': 'اپنا اکاؤنٹ حذف کریں؟', 'Deletes your account and everything in it, for good.': 'آپ کا اکاؤنٹ اور اس کا سب کچھ ہمیشہ کے لیے حذف کر دیتا ہے۔', 'Your profile and all readings are deleted for good.': 'آپ کی پروفائل اور تمام ریڈنگز ہمیشہ کے لیے حذف ہو جائیں گی۔', 'Files in Google Drive stay.': 'گوگل ڈرائیو کی فائلیں رہیں گی۔', 'Your account was deleted.': 'آپ کا اکاؤنٹ حذف ہو گیا۔', 'First save a backup file on this phone': 'پہلے اس فون پر بیک اپ فائل محفوظ کریں', 'Type DELETE to Confirm': 'تصدیق کے لیے انگریزی میں DELETE لکھیں', 'Please type DELETE.': 'براہِ کرم انگریزی میں DELETE لکھیں۔',

    // Bell
    'Notifications on This Phone': 'اس فون پر اطلاعات', 'Older than 7 days are deleted.': '7 دن سے پرانی اطلاعات حذف ہو جاتی ہیں۔', 'No Notifications Yet': 'ابھی کوئی اطلاع نہیں', 'Every email from the app also appears here for 7 days.': 'ایپ کی ہر ای میل 7 دن تک یہاں بھی نظر آتی ہے۔', 'We could not load this list': 'یہ فہرست نہیں کھل سکی', 'Check your internet and open it again.': 'انٹرنیٹ دیکھیں اور دوبارہ کھولیں۔', 'This browser cannot show notifications.': 'یہ براؤزر اطلاعات نہیں دکھا سکتا۔', 'On iPhone, add the app to your Home Screen first.': 'آئی فون پر پہلے ایپ کو ہوم اسکرین پر لگائیں۔', 'Blocked in your browser.': 'آپ کے براؤزر میں بند ہے۔', 'Allow notifications for this site in the browser settings.': 'براؤزر کی سیٹنگز میں اس ویب سائٹ کو اطلاعات کی اجازت دیں۔', 'Get the same messages on this phone, also when the app is closed.': 'یہی پیغامات اس فون پر پائیں، ایپ بند ہو تب بھی۔', 'Notifications are blocked.': 'اطلاعات بند ہیں۔', 'Allow them in your browser settings.': 'براؤزر کی سیٹنگز میں اجازت دیں۔', 'Notifications could not be turned on.': 'اطلاعات آن نہیں ہو سکیں۔',

    // About and how to use
    'is a secure, privacy-first application designed to help you log blood pressure, blood glucose, and pulse readings, uncover vital trends, and maintain full control of your personal health data.': 'ایک محفوظ ایپ ہے جو آپ کی رازداری کو پہلے رکھتی ہے۔ اس میں آپ بلڈ پریشر، بلڈ گلوکوز اور نبض لکھ سکتے ہیں، ان کا رجحان دیکھ سکتے ہیں، اور اپنی صحت کا ڈیٹا اپنے اختیار میں رکھ سکتے ہیں۔',
    'On This Page': 'اس صفحے پر', 'On this page': 'اس صفحے پر', 'Key Features': 'اہم خصوصیات', 'User Manual': 'استعمال کی گائیڈ', 'How to Navigate': 'ایپ میں کہاں کیا ہے', 'Change Preferences': 'ترجیحات بدلیں', 'Get the App': 'ایپ حاصل کریں', 'WhatsApp': 'واٹس ایپ', 'Version': 'ورژن',
    'Tap the orange + button.': 'نارنجی + بٹن دبائیں۔', 'Choose BP, Glucose or Pulse, type the numbers, and tap Save Reading.': 'بی پی، گلوکوز یا نبض چنیں، نمبر لکھیں، اور ریڈنگ محفوظ کریں دبائیں۔', 'Measure Blood Pressure Well': 'بلڈ پریشر درست چیک کریں', 'Rest for 5 minutes.': '5 منٹ آرام کریں۔', 'Sit with your back supported, feet flat and arm at heart level.': 'کمر کو سہارا دے کر بیٹھیں، پاؤں زمین پر سیدھے اور بازو دل کی سطح پر رکھیں۔', 'Do not smoke, exercise or drink coffee or tea in the 30 minutes before.': 'اس سے 30 منٹ پہلے سگریٹ، ورزش، چائے اور کافی سے پرہیز کریں۔', 'Change or Delete': 'تبدیل یا حذف کریں', 'History → tap a reading.': 'ہسٹری ← ریڈنگ کو دبائیں۔', 'The app asks before it deletes.': 'حذف کرنے سے پہلے ایپ پوچھتی ہے۔', 'After that, you can still tap Undo for a few seconds.': 'اس کے بعد بھی چند سیکنڈ تک آپ واپس لائیں دبا سکتے ہیں۔', 'See Your Trends': 'اپنا رجحان دیکھیں', 'Trends shows a chart for today, 2, 3 or 7 days.': 'رجحان میں آج، 2، 3 یا 7 دن کا چارٹ نظر آتا ہے۔', 'Tap More for up to 180 days or your own dates.': '180 دن تک یا اپنی تاریخوں کے لیے مزید دبائیں۔', 'Tap the chart to read a point.': 'کوئی نمبر پڑھنے کے لیے چارٹ دبائیں۔', 'The green area is the normal or target range.': 'سبز حصہ نارمل یا ہدف کی حد ہے۔', 'Give Your Doctor a Report': 'اپنے ڈاکٹر کو رپورٹ دیں', 'Profile → Backup & Exports → PDF Report.': 'پروفائل ← بیک اپ و ایکسپورٹ ← PDF رپورٹ۔', 'PIN, Fingerprint and Lock': 'پن، فنگر پرنٹ اور لاک', 'Your PIN opens it again, on the same page.': 'آپ کا پن اسے اسی صفحے پر دوبارہ کھولتا ہے۔', 'If your phone has a fingerprint reader, turn it on in Profile → Security.': 'اگر آپ کے فون میں فنگر پرنٹ ہے تو اسے پروفائل ← سیکیورٹی میں آن کریں۔', 'Without Internet': 'انٹرنیٹ کے بغیر', 'You can still record.': 'آپ پھر بھی ریڈنگ لکھ سکتے ہیں۔', 'Readings sync when you are online again.': 'انٹرنیٹ آنے پر ریڈنگز آن لائن محفوظ ہو جاتی ہیں۔', 'Put the App on Your Phone': 'ایپ اپنے فون پر لگائیں', 'in your browser and choose Add to Home Screen.': 'اپنے براؤزر میں کھولیں اور Add to Home Screen چنیں۔',

    // Reading ranges and explanations
    'Range': 'حد', 'Sources': 'ذرائع', 'The force of your blood against the walls of your arteries.': 'شریانوں کی دیواروں پر آپ کے خون کا دباؤ۔', 'Systolic, the first number, is when the heart beats.': 'پہلا نمبر سسٹولک ہے، جب دل دھڑکتا ہے۔', 'Diastolic, the second number, is between beats.': 'دوسرا نمبر ڈائسٹولک ہے، دو دھڑکنوں کے درمیان۔', 'In mmHg.': 'mmHg میں۔', 'If the two numbers are in different ranges, the higher range counts.': 'اگر دونوں نمبر الگ حدود میں ہوں تو زیادہ والی حد مانی جاتی ہے۔', '120/80 counts as Normal in this app.': 'اس ایپ میں 120/80 نارمل مانا جاتا ہے۔', 'The American Heart Association is one point stricter: it calls BP normal below 120/80.': 'امریکن ہارٹ ایسوسی ایشن ایک درجہ سخت ہے: وہ 120/80 سے کم کو نارمل کہتی ہے۔', 'The sugar in your blood, which gives your body energy.': 'آپ کے خون میں شوگر، جو جسم کو توانائی دیتی ہے۔', 'It changes with food, so each timing has its own range and they are never mixed.': 'یہ کھانے سے بدلتی ہے، اس لیے ہر وقت کی اپنی حد ہے اور انہیں کبھی ملایا نہیں جاتا۔', 'Normal and target numbers are in mg/dL.': 'نارمل اور ہدف کے نمبر mg/dL میں ہیں۔', 'mg/dL ÷ 18 = mmol/L.': '\u2066mg/dL ÷ 18 = mmol/L\u2069', 'How many times your heart beats in one minute (BPM), measured at rest.': 'آرام کی حالت میں آپ کا دل ایک منٹ میں کتنی بار دھڑکتا ہے (BPM)۔', 'These ranges are for most adults who are not pregnant.': 'یہ حدود زیادہ تر بالغ افراد کے لیے ہیں جو حاملہ نہیں۔', 'Your doctor may give you other targets.': 'آپ کا ڈاکٹر آپ کو الگ ہدف دے سکتا ہے۔',
    'Systolic, the first number, is the push when your heart beats.': 'پہلا نمبر سسٹولک ہے، یعنی دل دھڑکتے وقت کا دباؤ۔', 'Diastolic, the second number, is the push between beats.': 'دوسرا نمبر ڈائسٹولک ہے، یعنی دو دھڑکنوں کے درمیان کا دباؤ۔', 'Normal is 90 to 120 over 60 to 80 mmHg.': 'نارمل حد: سسٹولک 90 سے 120 اور ڈائسٹولک 60 سے 80 mmHg۔', 'The sugar in your blood.': 'آپ کے خون میں شوگر۔', 'The normal range depends on when you measure, so each timing has its own numbers.': 'نارمل حد اس پر ہے کہ آپ کب چیک کرتے ہیں، اس لیے ہر وقت کے اپنے نمبر ہیں۔', 'How many times your heart beats in one minute (BPM).': 'آپ کا دل ایک منٹ میں کتنی بار دھڑکتا ہے (BPM)۔', 'At rest, 60 to 100 is normal for most adults.': 'آرام کی حالت میں زیادہ تر بالغ افراد کے لیے 60 سے 100 نارمل ہے۔',
    'Shows how regularly you record, not how healthy you are.': 'یہ بتاتا ہے کہ آپ کتنی باقاعدگی سے لکھتے ہیں، یہ نہیں کہ آپ کتنے صحت مند ہیں۔', 'Every day needs BP 3 times, Pulse 3 times, Fasting 1 time and Post-Meal 3 times.': 'ہر دن بی پی 3 بار، نبض 3 بار، نہار منہ 1 بار اور کھانے کے بعد 3 بار چاہیے۔', 'Pre-Meal, Bedtime and Random are optional and do not change the score.': 'کھانے سے پہلے، سوتے وقت اور کسی بھی وقت والی ریڈنگز اختیاری ہیں اور اسکور نہیں بدلتیں۔', 'All your readings for the dates you chose.': 'آپ کی چنی ہوئی تاریخوں کی تمام ریڈنگز۔', 'Tap a reading to select it, then export or delete one or several.': 'ریڈنگ چننے کے لیے دبائیں، پھر ایک یا کئی ایکسپورٹ یا حذف کریں۔', 'Tap the arrow to see or change it.': 'دیکھنے یا تبدیل کرنے کے لیے تیر دبائیں۔', 'Chart': 'چارٹ', 'Each point is one reading.': 'ہر نقطہ ایک ریڈنگ ہے۔', 'Tap a point to read it.': 'پڑھنے کے لیے نقطہ دبائیں۔', 'Average, highest and lowest for the dates and type you chose above.': 'اوپر چنی ہوئی تاریخوں اور قسم کے لیے اوسط، سب سے زیادہ اور سب سے کم۔', 'How many of your readings were low, normal or high.': 'آپ کی کتنی ریڈنگز کم، نارمل یا زیادہ تھیں۔', 'Your newest readings for these dates.': 'ان تاریخوں کی تازہ ترین ریڈنگز۔', 'The arrow opens History with the same dates and type.': 'تیر انہی تاریخوں اور قسم کے ساتھ ہسٹری کھولتا ہے۔',
    'You can add what was going on when you measured, such as symptoms, food or medicine.': 'آپ لکھ سکتے ہیں کہ چیک کرتے وقت کیا حالت تھی، جیسے علامات، کھانا یا دوا۔', 'It helps your doctor.': 'اس سے آپ کے ڈاکٹر کو مدد ملتی ہے۔', 'You can leave it empty.': 'آپ اسے خالی چھوڑ سکتے ہیں۔', 'The time is now.': 'وقت ابھی کا ہے۔', 'Change it if you measured earlier.': 'اگر پہلے چیک کیا تھا تو بدل دیں۔', 'The orange ring shows how much of your profile is filled.': 'نارنجی دائرہ بتاتا ہے کہ آپ کی پروفائل کتنی بھری ہے۔', 'Your primary email is for login and all messages.': 'بنیادی ای میل لاگ اِن اور تمام پیغامات کے لیے ہے۔', 'Your recovery email gets a copy of security emails, in case you lose the first one.': 'متبادل ای میل پر سیکیورٹی ای میلز کی نقل آتی ہے، اگر پہلی ای میل آپ کے پاس نہ رہے۔', 'An orange sign means the email is verified.': 'نارنجی نشان کا مطلب ہے کہ ای میل تصدیق شدہ ہے۔', 'If the sign is grey, tap it to verify.': 'اگر نشان سرمئی ہو تو تصدیق کے لیے اسے دبائیں۔', 'Your name, date of birth and gender are printed on your reports.': 'آپ کا نام، تاریخِ پیدائش اور جنس رپورٹوں پر چھپتی ہے۔', 'Who should be called, your address and your blood group.': 'کسے کال کی جائے، آپ کا پتہ اور خون کا گروپ۔', 'They are printed on your PDF report.': 'یہ آپ کی PDF رپورٹ پر چھپتے ہیں۔', 'Allergies, conditions and medicines your doctor should know.': 'الرجی، بیماریاں اور دوائیں جو ڈاکٹر کو معلوم ہونی چاہئیں۔', 'A 12-character code that opens your account if you cannot get emails.': '12 حروف کا کوڈ جو ای میلز نہ ملنے پر آپ کا اکاؤنٹ کھولتا ہے۔', 'Keep it on paper or in another safe place.': 'اسے کاغذ پر یا کسی اور محفوظ جگہ رکھیں۔', 'PDF is for your doctor.': 'PDF آپ کے ڈاکٹر کے لیے ہے۔', 'CSV opens in Excel or Google Sheets.': 'CSV ایکسل یا گوگل شیٹس میں کھلتی ہے۔', 'The Backup File holds everything, so you can bring it back later.': 'بیک اپ فائل میں سب کچھ ہوتا ہے، تاکہ آپ بعد میں واپس لا سکیں۔', 'Connect your own Google Drive to keep copies there.': 'نقلیں رکھنے کے لیے اپنی گوگل ڈرائیو جوڑیں۔', 'Google ends the connection after 1 hour, so the app may ask again.': 'گوگل 1 گھنٹے بعد رابطہ ختم کر دیتا ہے، اس لیے ایپ دوبارہ پوچھ سکتی ہے۔',

    // Messages about problems
    'Please enter your name.': 'براہِ کرم اپنا نام لکھیں۔', 'Please enter your email.': 'براہِ کرم اپنی ای میل لکھیں۔', 'This email is not complete.': 'یہ ای میل مکمل نہیں۔', 'Example: name@gmail.com': 'مثال: name@gmail.com', 'Use at least 8 characters, with a letter and a number.': 'کم از کم 8 حروف لکھیں، جن میں ایک حرف اور ایک عدد ہو۔', 'The PIN needs 5 digits.': 'پن میں 5 ہندسے ہونے چاہئیں۔', 'The two PINs are not the same.': 'دونوں پن ایک جیسے نہیں۔', 'Please enter all 6 digits.': 'براہِ کرم پورے 6 ہندسے لکھیں۔', 'Please choose your date of birth.': 'براہِ کرم اپنی تاریخِ پیدائش چنیں۔', 'Please check this date.': 'براہِ کرم یہ تاریخ دیکھ لیں۔', 'Please choose one.': 'براہِ کرم ایک چنیں۔', 'Please use a different email than your primary email.': 'براہِ کرم بنیادی ای میل سے الگ ای میل لکھیں۔', 'The app needs your permission to keep your readings.': 'آپ کی ریڈنگز محفوظ رکھنے کے لیے ایپ کو آپ کی اجازت چاہیے۔', 'Please accept both to continue.': 'آگے بڑھنے کے لیے دونوں قبول کریں۔', 'Please enter your password.': 'براہِ کرم اپنا پاس ورڈ لکھیں۔', 'Please enter your current password.': 'براہِ کرم اپنا موجودہ پاس ورڈ لکھیں۔', 'Please choose a different password.': 'براہِ کرم کوئی اور پاس ورڈ چنیں۔', 'Please enter your backup code.': 'براہِ کرم اپنا بیک اپ کوڈ لکھیں۔', 'A new code is on its way.': 'نیا کوڈ بھیج دیا گیا ہے۔', 'This email already has an account.': 'اس ای میل کا اکاؤنٹ پہلے سے موجود ہے۔', 'Please log in.': 'براہِ کرم لاگ اِن کریں۔', 'Please log in again.': 'براہِ کرم دوبارہ لاگ اِن کریں۔',
    'Wrong email or password.': 'ای میل یا پاس ورڈ غلط ہے۔', 'Wrong password.': 'پاس ورڈ غلط ہے۔', 'Wrong PIN.': 'پن غلط ہے۔', 'Too many wrong tries.': 'کئی بار غلط کوشش ہوئی۔', 'Please use your password.': 'براہِ کرم اپنا پاس ورڈ استعمال کریں۔', 'This email address is not complete.': 'یہ ای میل پتہ مکمل نہیں۔', 'This account is switched off.': 'یہ اکاؤنٹ بند ہے۔', 'Please contact us.': 'براہِ کرم ہم سے رابطہ کریں۔', 'Too many tries.': 'بہت زیادہ کوششیں ہوئیں۔', 'Please wait a few minutes, or reset your password.': 'براہِ کرم چند منٹ انتظار کریں، یا پاس ورڈ دوبارہ بنائیں۔', 'Please check it and try again.': 'براہِ کرم دیکھ کر دوبارہ کوشش کریں۔', 'Please choose a longer password.': 'براہِ کرم زیادہ لمبا پاس ورڈ چنیں۔', 'For your safety, log out, log in again, and then try once more.': 'حفاظت کے لیے لاگ آؤٹ کریں، دوبارہ لاگ اِن کریں، پھر کوشش کریں۔', 'Something went wrong.': 'کچھ غلط ہو گیا۔', 'Something went wrong on our side.': 'ہماری طرف کچھ غلط ہو گیا۔', 'Please try again.': 'براہِ کرم دوبارہ کوشش کریں۔', 'We could not reach the server.': 'سرور سے رابطہ نہیں ہو سکا۔', 'Check your internet and try again.': 'انٹرنیٹ دیکھیں اور دوبارہ کوشش کریں۔', 'This code has expired.': 'اس کوڈ کا وقت ختم ہو گیا۔', 'Ask for a new one.': 'نیا کوڈ منگوائیں۔', 'Too many wrong codes.': 'کئی بار غلط کوڈ لکھا گیا۔', 'This code is not correct.': 'یہ کوڈ درست نہیں۔', 'This request has expired.': 'اس درخواست کا وقت ختم ہو گیا۔', 'Please start again.': 'براہِ کرم دوبارہ شروع کریں۔',
    'The fingerprint was not accepted, or it was cancelled.': 'فنگر پرنٹ قبول نہیں ہوا، یا منسوخ کر دیا گیا۔', 'Please try again, or use your PIN.': 'دوبارہ کوشش کریں، یا پن استعمال کریں۔', 'Your phone could not check the fingerprint.': 'آپ کا فون فنگر پرنٹ چیک نہیں کر سکا۔', 'Saved on this phone.': 'اس فون پر محفوظ ہو گیا۔', 'It will sync when you are back online.': 'انٹرنیٹ آنے پر آن لائن محفوظ ہو جائے گا۔', 'Some readings are not synced yet.': 'کچھ ریڈنگز ابھی آن لائن محفوظ نہیں ہوئیں۔', 'Your password changed after this code was made, so it cannot be shown.': 'یہ کوڈ بننے کے بعد آپ کا پاس ورڈ بدل گیا، اس لیے یہ نہیں دکھایا جا سکتا۔', 'Please make a new code.': 'براہِ کرم نیا کوڈ بنائیں۔', 'This could not load.': 'یہ نہیں کھل سکا۔', 'Check your internet and open this page again.': 'انٹرنیٹ دیکھیں اور یہ صفحہ دوبارہ کھولیں۔', 'The report could not load.': 'رپورٹ نہیں کھل سکی۔', 'The PDF tool could not load.': 'PDF بنانے والا حصہ نہیں کھل سکا۔', 'Google could not load.': 'گوگل نہیں کھل سکا۔', 'Google Drive is not connected.': 'گوگل ڈرائیو جڑی ہوئی نہیں۔', 'Connect it first.': 'پہلے اسے جوڑیں۔', 'Google Drive did not accept the file.': 'گوگل ڈرائیو نے فائل قبول نہیں کی۔', 'Check that it is connected.': 'دیکھیں کہ وہ جڑی ہوئی ہے۔', 'This is not a My Health Journal backup file.': 'یہ My Health Journal کی بیک اپ فائل نہیں۔', 'This backup belongs to another account.': 'یہ بیک اپ کسی اور اکاؤنٹ کا ہے۔', 'The log is still empty.': 'ریکارڈ ابھی خالی ہے۔', 'Copying did not work.': 'کاپی نہیں ہو سکا۔', 'Press and hold the text to copy it.': 'کاپی کرنے کے لیے متن کو دبا کر رکھیں۔'
  };

  const DAYS = { Mon: 'پیر', Tue: 'منگل', Wed: 'بدھ', Thu: 'جمعرات', Fri: 'جمعہ', Sat: 'ہفتہ', Sun: 'اتوار' };
  const MONTHS = { Jan: 'جنوری', Feb: 'فروری', Mar: 'مارچ', Apr: 'اپریل', May: 'مئی', Jun: 'جون', Jul: 'جولائی', Aug: 'اگست', Sep: 'ستمبر', Sept: 'ستمبر', Oct: 'اکتوبر', Nov: 'نومبر', Dec: 'دسمبر' };
  Object.assign(T, DAYS);
  const MONTH = '(' + Object.keys(MONTHS).join('|') + ')';
  const ltr = s => `\u2066${s}\u2069`;           // keeps times and units in their own order
  const known = s => T[s] ?? translate(s) ?? s;  // names inside a sentence

  /* Texts with numbers or names in them. A function may return null when it does not fit. */
  const P = [
    [/^\d{1,2}:\d\d(:\d\d)?\s?(AM|PM)$/, m => ltr(m[0])],
    [new RegExp(`^(\\d{1,2}) ${MONTH}( \\d{4})?$`), m => `${m[1]} ${MONTHS[m[2]]}${m[3] || ''}`],
    [new RegExp(`^${MONTH} (\\d{1,2})$`), m => `${m[2]} ${MONTHS[m[1]]}`],
    [/^(\d+) Days?$/, m => `${m[1]} دن`],
    [/^Every (\d+) [Dd]ays$/, m => `ہر ${m[1]} دن بعد`],
    [/^Every 2 Weeks$/, () => 'ہر 2 ہفتے بعد'],
    [/^Backup runs every day\.$/, () => 'بیک اپ ہر روز چلے گا۔'],
    [/^Backup runs every (\d+) days\.$/, m => `بیک اپ ہر ${m[1]} دن بعد چلے گا۔`],
    [/^(\d+) (?:Reading|reading)s?$/, m => `${m[1]} ریڈنگز`],
    [/^(\d+) Readings? on (\d+) Days?$/, m => `${m[2]} دن میں ${m[1]} ریڈنگز`],
    [/^Measurement Score (\d+)%$/, m => `پیمائش کا اسکور ${m[1]}%`],
    [/^(\d+) selected$/, m => `${m[1]} منتخب`],
    [/^(\d+) Done$/, m => `${m[1]} ہو گئیں`],
    [/^(\d+) of (\d+)$/, m => `${m[2]} میں سے ${m[1]}`],
    [/^(\d+) of 10 filled$/, m => `10 میں سے ${m[1]} مکمل`],
    [/^(\d+) years?$/, m => `${m[1]} سال`],
    [/^(\d+) months?$/, m => `${m[1]} ماہ`],
    [/^(\d+) times?$/, m => `${m[1]} بار`],
    [/^last on (.+)$/, m => `آخری بار ${known(m[1])}`],
    [/^Step (\d) of 3$/, m => `3 میں سے مرحلہ ${m[1]}`],
    [/^Send a New Code in (\d+) s$/, m => `${m[1]} سیکنڈ بعد نیا کوڈ بھیجیں`],
    [/^Welcome Back, (.+)$/, m => `دوبارہ خوش آمدید، ${m[1]}`],
    [/^Welcome, (.+)\.$/, m => `خوش آمدید، ${m[1]}۔`],
    [/^You logged out fully, so (\S+) needs its password once\.$/, m => `آپ مکمل لاگ آؤٹ ہو چکے ہیں، اس لیے ${ltr(m[1])} کا پاس ورڈ ایک بار چاہیے۔`],
    [/^(\S+@\S+) and its PIN are removed from this phone\.$/, m => `${ltr(m[1])} اور اس کا پن اس فون سے ہٹا دیے جائیں گے۔`],
    [/^(\d+) (?:try|tries) left\.$/, m => `${m[1]} کوششیں باقی ہیں۔`],
    [/^Please wait (\d+) min, or reset your password\.$/, m => `براہِ کرم ${m[1]} منٹ انتظار کریں، یا پاس ورڈ دوبارہ بنائیں۔`],
    [/^(?:Below|below) ([\d.]+)$/, m => `${m[1]} سے کم`],
    [/^(?:Above|above|>) ([\d.]+)$/, m => `${m[1]} سے زیادہ`],
    [/^([\d.]+) or more$/, m => `${m[1]} یا زیادہ`],
    [/^> ([\d.]+) to ([\d.]+)$/, m => `${m[1]} سے زیادہ، ${m[2]} تک`],
    [/^([\d.]+) to ([\d.]+)$/, m => `${m[1]} سے ${m[2]}`],
    [/^or (.+)$/, m => (/\d/.test(m[1]) && translate(m[1]) ? `یا ${translate(m[1])}` : null)],
    [/^and (.+)$/, m => (/\d/.test(m[1]) && translate(m[1]) ? `اور ${translate(m[1])}` : null)],
    [/^(Normal|Target) ([\d.]+)–([\d.]+)$/, m => `${T[m[1]]} ${m[2]} سے ${m[3]}`],
    [/^Example: ([\d.]+)$/, m => `مثال: ${m[1]}`],
    [/^What is this\? (.+)$/, m => `یہ کیا ہے؟ ${known(m[1])}`],
    [/^Show (.+)$/, m => (/password|pin/.test(m[1]) ? (/pin/.test(m[1]) ? 'پن دکھائیں' : 'پاس ورڈ دکھائیں') : null)],
    [/^No (.+) recorded yet$/, m => `ابھی ${known(m[1])} کی کوئی ریڈنگ نہیں`],
    [/^No (.+) in These Dates$/, m => (m[1] === 'Readings' ? 'ان تاریخوں میں کوئی ریڈنگ نہیں' : `ان تاریخوں میں ${known(m[1])} کی کوئی ریڈنگ نہیں`)],
    [/^Record (Blood Pressure|Blood Glucose|Glucose|Pulse)$/, m => `${T[m[1]]} لکھیں`],
    [/^(Blood Pressure|Blood Glucose|Pulse) Trends$/, m => `${T[m[1]]} کا رجحان`],
    [/^Edit (Contact|Personal|Address & Emergency|Health Notes)$/, m => `${T[m[1]]} تبدیل کریں`],
    [/^(Blood Pressure|Blood Glucose|Pulse):? (.+)$/, m => (T[m[2]] ? `${T[m[1]]}: ${T[m[2]]}` : null)],
    [/^Recorded Today: (.+)$/, m => `آج لکھی گئیں: ${known(m[1])}`],
    [/^Optional: (.+)$/, m => `اختیاری: ${known(m[1])}`],
    [/^Last Backup: (.+)$/, m => `آخری بیک اپ: ${known(m[1])}`],
    [/^Made on (.+)\.$/, m => `${known(m[1])} کو بنایا گیا۔`],
    [/^Delete (\d+) Readings\?$/, m => `${m[1]} ریڈنگز حذف کریں؟`],
    [/^Delete (\d+) Readings$/, m => `${m[1]} ریڈنگز حذف کریں`],
    [/^(\d+) readings deleted\.$/, m => `${m[1]} ریڈنگز حذف ہو گئیں۔`],
    [/^(.+) reading deleted\.$/, m => `${known(m[1])} کی ریڈنگ حذف ہو گئی۔`],
    [/^(.+) reading changed\.$/, m => `${known(m[1])} کی ریڈنگ تبدیل ہو گئی۔`],
    [/^(\d+) readings? will be deleted for good\.$/, m => `${m[1]} ریڈنگز ہمیشہ کے لیے حذف ہو جائیں گی۔`],
    [/^Export (\d+) Readings?$/, m => `${m[1]} ریڈنگز ایکسپورٹ کریں`],
    [/^It has (\d+) readings?\.$/, m => `اس میں ${m[1]} ریڈنگز ہیں۔`],
    [/^(\d+) new readings? added\.$/, m => `${m[1]} نئی ریڈنگز شامل ہو گئیں۔`],
    [/^(Systolic|Diastolic|Pulse) ([\d.]+) is unusual\.$/, m => `${T[m[1]]} ${m[2]} غیر معمولی ہے۔`],
    [/^([\d.]+) (mg\/dL|mmol\/L) is unusual\.$/, m => `${ltr(`${m[1]} ${m[2]}`)} غیر معمولی ہے۔`],
    [/^Most are between ([\d.]+) and ([\d.]+)\.$/, m => `عام طور پر یہ ${m[1]} سے ${m[2]} کے درمیان ہوتا ہے۔`],
    [/^We send a link to (\S+)\.$/, m => `ہم ${ltr(m[1])} پر ایک لنک بھیجتے ہیں۔`],
    [/^Open the link we sent to (\S+)\.$/, m => `${ltr(m[1])} پر بھیجا گیا لنک کھولیں۔`],
    [/^Waiting for you to confirm (\S+)\.$/, m => `${ltr(m[1])} کی تصدیق کا انتظار ہے۔`],
    [/^We send a 6-digit code to (\S+)\.$/, m => `ہم ${ltr(m[1])} پر 6 ہندسوں کا کوڈ بھیجتے ہیں۔`],
    [/^Verify (Primary Email|Recovery Email)$/, m => `${T[m[1]]} کی تصدیق`],
    [/^(?:Your )?(Primary Email|Recovery Email)(?: is)? verified\.$/, m => `${T[m[1]]} کی تصدیق ہو گئی۔`],
    [/^(Primary Email|Recovery Email): (Verified|Not verified)$/, m => `${T[m[1]]}: ${m[2] === 'Verified' ? 'تصدیق شدہ' : 'تصدیق نہیں ہوئی'}`],
    [/^(\d+) Emails? Found$/, m => `${m[1]} ای میلز ملیں`],
    [/^(\d+) Emails in (\d+) Groups$/, m => `${m[2]} گروپس میں ${m[1]} ای میلز`],
    [/^(.+) \((\d+)\)$/, m => (T[m[1]] ? `${T[m[1]]} (${m[2]})` : null)],
    [/^(BP|Glucose|Pulse|Fasting|Pre-Meal|Post-Meal|Bedtime|Random) ([\d.]+)$/, m => `${T[m[1]]} ${m[2]}`],
    [/^Pulse (\d+) BPM$/, m => `نبض ${ltr(m[1] + ' BPM')}`],
    [/^[\d./]+ (mmHg|BPM|mg\/dL|mmol\/L|KB)$/, m => ltr(m[0])],
    [/^(BP|Glucose|Pulse) and (BP|Glucose|Pulse)$/, m => `${T[m[1]]} اور ${T[m[2]]}`]
  ];

  const memory = new Map();
  /* Returns the Urdu text, or null when something in it is not known. */
  function translate(text) {
    if (Object.hasOwn(T, text)) return T[text];
    if (memory.has(text)) return memory.get(text);
    let out = null;
    for (const [re, make] of P) { const m = re.exec(text); if (m && (out = make(m)) !== null) break; }
    // Several sentences, or a list: only when every part is known.
    out ??= join(text.replace(/([.?!]) (?=\S)/g, '$1\n').split('\n'), ' ') ?? join(text.split(' · '), ' · ') ?? join(text.split(', '), '، ');
    if (memory.size > 800) memory.clear();
    memory.set(text, out);
    return out;
  }
  function join(parts, by) {
    if (parts.length < 2) return null;
    const done = parts.map(p => (/[A-Za-z]/.test(p) ? translate(p) : p));
    return done.includes(null) ? null : done.join(by);
  }
  const clean = s => s.trim().replace(/\s+/g, ' ');

  // Names, codes, emails and the long English pages stay as they are.
  const SKIP = 'script, style, .wordmark, #homeName, #pName, #pEmail, #pUserId, .code, .notif, .email-group, [data-lang], [data-file]';
  function skipped(el) {
    const box = el?.closest(SKIP);
    return !!box && !(box.matches('[data-file]') && el.closest('[data-ranges]'));
  }

  function changeText(node) {
    const raw = node.data, text = clean(raw);
    if (!/[A-Za-z]/.test(text)) return;
    const parent = node.parentElement;
    if (!parent || skipped(parent)) return;
    const next = translate(text);
    if (next === null) return;
    // The saved value of a choice stays English.
    if (parent.tagName === 'OPTION' && !parent.hasAttribute('value')) parent.setAttribute('value', text);
    const now = raw.match(/^\s*/)[0] + next + raw.match(/\s*$/)[0];
    if (now !== raw) node.data = now;
  }
  const ATTRIBUTES = ['placeholder', 'aria-label'];
  function changeAttributes(el) {
    for (const name of ATTRIBUTES) {
      const value = el.getAttribute(name);
      if (!value || !/[A-Za-z]/.test(value) || skipped(el)) continue;
      const next = translate(clean(value));
      if (next !== null && next !== value) el.setAttribute(name, next);
    }
  }
  function changeAll(root) {
    if (root.nodeType === Node.TEXT_NODE) return changeText(root);
    if (root.nodeType !== Node.ELEMENT_NODE) return;
    changeAttributes(root);
    for (const el of root.querySelectorAll('[placeholder], [aria-label]')) changeAttributes(el);
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walk.nextNode()) nodes.push(walk.currentNode);
    nodes.forEach(changeText);
  }

  changeAll(document.body);
  new MutationObserver(changes => {
    for (const c of changes) {
      if (c.type === 'characterData') changeText(c.target);
      else if (c.type === 'attributes') changeAttributes(c.target);
      else c.addedNodes.forEach(changeAll);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
})();
