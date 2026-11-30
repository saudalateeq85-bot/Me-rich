// Arabic / English. English is written in the code; in Arabic mode, text on screen is
// swapped for its translation as it appears (exact sentences + patterns for ones with
// names and numbers). Things people type (names, chat, flag names) are left alone.
(function (root) {
  const KEY = 'lg_lang';
  let lang = 'en';
  try { lang = localStorage.getItem(KEY) || ((navigator.language || '').toLowerCase().startsWith('ar') ? 'ar' : 'en'); } catch { /* ignore */ }

  const AR = {
    // ---- sign-in & home
    '🚩 Land Grab': '🚩 لاند جراب',
    'Land Grab': 'لاند جراب',
    'Run around in real life. Take the land. Steal your friends’ turf.': 'اركض في الواقع، استولِ على الأرض، واسرق أراضي أصحابك!',
    'Sign in with Google': 'تسجيل الدخول بحساب Google',
    'Loading…': 'جارٍ التحميل…',
    'Log in': 'تسجيل الدخول', 'Sign up': 'حساب جديد', 'Create account': 'إنشاء حساب',
    'Username': 'اسم المستخدم', 'Password': 'كلمة المرور',
    'Privacy & safety': 'الخصوصية والأمان',
    '👋 Welcome!': '👋 أهلاً وسهلاً!',
    'Pick your player name. Friends will see it on the map.': 'اختر اسمك في اللعبة. سيراه أصحابك على الخريطة.',
    'Player name': 'اسم اللاعب', '3–16 letters, numbers or _': 'من 3 إلى 16 حرفًا إنجليزيًا أو رقمًا أو _',
    'Let’s go': 'يلّا نبدأ', 'Use a different Google account': 'استخدم حساب Google آخر',
    'Log out': 'تسجيل الخروج', 'Your avatar': 'شخصيتك',
    '🎲 Randomize': '🎲 عشوائي', 'Save avatar': 'حفظ الشخصية', 'Saved ✓': 'تم الحفظ ✓',
    'Play': 'العب', '👑 Host a game': '👑 أنشئ لعبة', 'or join friends': 'أو انضم لأصحابك',
    'ROOM CODE': 'رمز الغرفة', 'Join': 'انضمام', '👀 Watch': '👀 مشاهدة',
    'Watch on a big screen without playing': 'شاهد اللعبة على شاشة كبيرة بدون لعب',
    '📲 Install the app': '📲 ثبّت التطبيق', 'How to play': 'طريقة اللعب',
    'Delete my account': 'حذف حسابي',
    '📲 Install Land Grab': '📲 تثبيت لاند جراب', 'Got it': 'فهمت',
    'Close': 'إغلاق', 'Cancel': 'إلغاء', 'Send': 'إرسال', 'Undo': 'تراجع', '↶ Undo': '↶ تراجع', 'Clear': 'مسح',
    // avatar options
    'Skin': 'لون البشرة', 'Team color': 'لون الفريق', 'Hair': 'الشعر', 'Hair color': 'لون الشعر',
    'Eyes': 'العيون', 'Mouth': 'الفم', 'Hat': 'القبعة', 'Pet': 'الحيوان الأليف',
    none: 'بدون', short: 'قصير', spiky: 'شائك', long: 'طويل', curly: 'مجعّد',
    dots: 'نقاط', happy: 'سعيد', wink: 'غمزة', sleepy: 'نعسان', cool: 'نظارة',
    smile: 'ابتسامة', grin: 'ضحكة', open: 'مفتوح', flat: 'مستقيم', tongue: 'لسان',
    cap: 'كاب', crown: 'تاج', beanie: 'طاقية', party: 'حفلة', headphones: 'سماعات',
    wizard: 'ساحر', viking: 'فايكنج', ninja: 'نينجا', halo: 'هالة', cat: 'قطة', dog: 'كلب', dragon: 'تنين',
    // profile
    'new ones every day': 'تتجدد كل يوم', 'Done!': 'تم!',
    '📜 Match history': '📜 سجل المباريات', '🏆 Leaderboard': '🏆 لوحة الصدارة',
    'No games yet — go play one!': 'لا توجد مباريات بعد — العب أول مباراة!',
    'Couldn’t load the leaderboard.': 'تعذّر تحميل لوحة الصدارة.',
    'No one has finished a game yet.': 'لم يُنهِ أحد مباراة بعد.',
    // ---- game screen
    'ROOM': 'غرفة', 'Leave room': 'مغادرة الغرفة', 'Invite friends': 'ادعُ أصحابك', 'Chat': 'الدردشة',
    'Sound on/off': 'تشغيل/إيقاف الصوت', 'Center on me': 'اذهب لموقعي', 'Satellite / street': 'قمر صناعي / شوارع',
    'How do you want to play?': 'كيف تبي تلعب؟',
    '🏃 Run with GPS': '🏃 الجري بالـ GPS', '📷 QR-code flags': '📷 أعلام QR',
    '👑 Make the play area': '👑 حدّد منطقة اللعب',
    '🚶 Walk to draw the map': '🚶 امشِ لرسم الخريطة',
    '📹 Also film a video while walking': '📹 صوّر فيديو أثناء المشي',
    'Search a place…': 'ابحث عن مكان…', 'Land size': 'حجم المربعات', 'Game length': 'مدة اللعبة',
    'Allow test mode (move with arrows instead of running — for trying it at home)': 'السماح بوضع التجربة (التحرك بالأسهم بدل الجري — للتجربة في البيت)',
    'Allow test mode': 'السماح بوضع التجربة',
    'Tap the map to add corners': 'اضغط على الخريطة لإضافة الزوايا',
    '🧊 Preview in 3D & confirm': '🧊 معاينة ثلاثية الأبعاد وتأكيد',
    '📹 Your recording will be shared with the room.': '📹 سيتم مشاركة تسجيلك مع الغرفة.',
    '📍 Pick your starting land': '📍 اختر أرض البداية',
    'Tap anywhere inside the glowing area to claim your starting plot. You can move it until the game starts.': 'اضغط في أي مكان داخل المنطقة المضيئة لتأخذ أرض البداية. تقدر تغيّرها قبل بداية اللعبة.',
    '◀ Change area': 'تغيير المنطقة ▶', 'Start game ▶': '◀ ابدأ اللعبة',
    'Players who don’t pick get a random spot.': 'اللي ما يختار ياخذ مكانًا عشوائيًا.',
    '🏃 Go grab land!': '🏃 يلّا خذ أراضي!',
    'Run out of your land to draw a trail, then run back in to capture everything inside the loop.': 'اطلع من أرضك عشان ترسم مسارًا، وبعدين ارجع لها عشان تستولي على كل شي داخل الدائرة.',
    '🏃 Run (GPS)': '🏃 جري (GPS)', '🎮 Test mode': '🎮 وضع التجربة',
    'End game now': 'إنهاء اللعبة الآن', '🏁 Game over': '🏁 انتهت اللعبة', 'Show results': 'عرض النتائج',
    'Play again': 'العب مرة ثانية', 'New area': 'منطقة جديدة', 'New setup': 'إعداد جديد',
    '🧊 3D view': '🧊 عرض ثلاثي الأبعاد', '📹 Area video': '📹 فيديو المنطقة',
    'Game options': 'خيارات اللعبة', '👥 Teams (Red vs Blue)': '👥 فرق (الأحمر ضد الأزرق)',
    '⚡ Power-ups on the map (🛡️ shields & 💣 land bombs)': '⚡ قوى خارقة على الخريطة (🛡️ دروع و💣 قنابل أرض)',
    '💬 Room chat (turn off for young kids)': '💬 دردشة الغرفة (أطفئها للأطفال الصغار)',
    'Pick your team:': 'اختر فريقك:', '🔴 Red team': '🔴 الفريق الأحمر', '🔵 Blue team': '🔵 الفريق الأزرق',
    'Red team': 'الفريق الأحمر', 'Blue team': 'الفريق الأزرق', 'Red': 'أحمر', 'Blue': 'أزرق',
    '📷 QR-code flags ': '📷 أعلام QR',
    'Print one QR code per flag and hide them around the yard or park. Players run to them and scan them with the game to capture — and steal — flags. Works on any iPad or phone, no GPS needed.': 'اطبع رمز QR لكل علم وخبّها في الحوش أو الحديقة. اللاعبين يركضون لها ويمسحونها باللعبة عشان يستولون على الأعلام — ويسرقونها! تشتغل على أي آيباد أو جوال بدون GPS.',
    'How many flags': 'عدد الأعلام', '🚩 Make the flags': '🚩 أنشئ الأعلام',
    '🙈 Get ready!': '🙈 استعدوا!', '🖨️ Print & hide the flags': '🖨️ اطبع الأعلام وخبّها',
    'Print the QR codes, cut them out and hide them around your play area. Give each flag a fun name if you like (like “Big tree”).': 'اطبع رموز QR، قصّها، وخبّها حول منطقة اللعب. تقدر تعطي كل علم اسمًا حلوًا (مثل «الشجرة الكبيرة»).',
    '🖨️ Print the QR codes': '🖨️ اطبع رموز QR', '◀ Change setup': 'تغيير الإعداد ▶',
    '🚩 Find & scan the flags!': '🚩 دوّر على الأعلام وامسحها!', '📷 Scan a flag': '📷 امسح علمًا',
    'or type a code': 'أو اكتب الرمز', 'OK': 'تم', '🏳️ Free': '🏳️ متاح',
    'Go find another flag!': 'دوّر على علم ثاني!', 'Hmm, try again': 'حاول مرة ثانية',
    '⏳ Setting up the game…': '⏳ جارٍ إعداد اللعبة…', '📍 Players are picking their starting land': '📍 اللاعبين يختارون أرض البداية',
    '🏁 Game on!': '🏁 اللعبة شغّالة!', '🙋 Join the game instead': '🙋 انضم للعبة بدلاً من ذلك',
    'Point the camera at a flag’s QR code': 'وجّه الكاميرا نحو رمز QR الخاص بالعلم',
    'Checking…': 'جارٍ التحقق…',
    'The camera isn’t available. Allow camera access for this site, or close this and type the code under the QR instead.': 'الكاميرا غير متاحة. اسمح للموقع باستخدام الكاميرا، أو أغلق هذا واكتب الرمز المكتوب تحت الـ QR.',
    // recording
    'REC': 'تسجيل', 'DRAWING': 'رسم', '⏹ Finish map': '⏹ إنهاء الخريطة', '⏹ Stop & make map': '⏹ إيقاف وصنع الخريطة',
    '📍 Corner here': '📍 زاوية هنا', 'Undo last corner': 'تراجع عن آخر زاوية', 'finding location…': 'جارٍ تحديد الموقع…',
    'Walk around the edge of your play area. At each corner, tap 📍 Corner here.': 'امشِ حول حدود منطقة اللعب. عند كل زاوية اضغط 📍 زاوية هنا.',
    'Walk along the edge. At each corner, stop for a second and tap 📍 Corner here.': 'امشِ على الحدود. عند كل زاوية وقّف ثانية واضغط 📍 زاوية هنا.',
    '✅ You’re back at the start — tap Finish map!': '✅ رجعت لنقطة البداية — اضغط إنهاء الخريطة!',
    '⚠️ No location yet. Check that location is allowed for this browser.': '⚠️ لا يوجد موقع بعد. تأكد إن المتصفح مسموح له بالوصول للموقع.',
    'Waiting for a stronger GPS signal — step into the open.': 'بانتظار إشارة GPS أقوى — اطلع لمكان مفتوح.',
    'Still finding your location — wait a moment and try again.': 'ما زلنا نحدد موقعك — انتظر لحظة وحاول مرة ثانية.',
    'That’s the same spot as your last corner — walk to the next corner first.': 'هذا نفس مكان الزاوية السابقة — امشِ للزاوية الجاية أول.',
    'You tapped fewer than 3 corners, so your walked path was used instead.': 'ضغطت أقل من 3 زوايا، فاستخدمنا المسار اللي مشيته بدلاً منها.',
    'No location came through. Allow location for this browser, then try again outdoors.': 'ما وصلنا أي موقع. اسمح للمتصفح بالوصول للموقع وحاول مرة ثانية في مكان مفتوح.',
    'Camera not available — recording your GPS path only': 'الكاميرا غير متاحة — بنسجل مسار الـ GPS فقط',
    'Location is blocked — allow location access to record the area': 'الموقع محظور — اسمح بالوصول للموقع عشان تسجّل المنطقة',
    'This device can’t share its location': 'هذا الجهاز لا يستطيع مشاركة موقعه',
    'Throw away this recording?': 'تبي تحذف هذا التسجيل؟',
    'Record the area or tap at least 3 corners first': 'سجّل المنطقة أو اضغط 3 زوايا على الأقل أولاً',
    'Is this your play area?': 'هذي منطقة لعبك؟',
    'Made from your recording. Spin it around to check it.': 'مصنوعة من تسجيلك. لفّها وتأكد منها.',
    'Spin it around to check it.': 'لفّها وتأكد منها.',
    '↺ Redo': '↺ إعادة', '✓ Confirm area': '✓ تأكيد المنطقة',
    'Fix the corners on the map, or record again.': 'عدّل الزوايا على الخريطة أو سجّل من جديد.',
    'Showing a simple 3D view (the 3D city map couldn’t load).': 'عرض ثلاثي الأبعاد بسيط (تعذّر تحميل خريطة المدينة ثلاثية الأبعاد).',
    '3D view isn’t supported on this device, but you can still confirm the area.': 'العرض ثلاثي الأبعاد غير مدعوم على هذا الجهاز، لكن تقدر تأكد المنطقة.',
    '🧊 3D view ': '🧊 عرض ثلاثي الأبعاد',
    'Drag to look around. Land is shown in each player’s color.': 'اسحب عشان تتفرج. كل أرض بلون صاحبها.',
    '📹 Recording shared with the room': '📹 تمت مشاركة التسجيل مع الغرفة',
    '📹 The play area': '📹 منطقة اللعب',
    // GPS
    'Waiting for your location… allow location access in your browser.': 'بانتظار موقعك… اسمح بالوصول للموقع في المتصفح.',
    'This device has no GPS / location support': 'هذا الجهاز لا يدعم GPS أو الموقع',
    '📍 Location not working?': '📍 الموقع ما يشتغل؟',
    '📍 Location not working? Tap here': '📍 الموقع ما يشتغل؟ اضغط هنا',
    '📍 Location is turned off for this game': '📍 الموقع مقفل لهذي اللعبة',
    '📍 This device’s location is too rough': '📍 موقع هذا الجهاز غير دقيق',
    '📍 No location is coming through': '📍 ما يوصلنا أي موقع',
    'How to turn location on:': 'طريقة تشغيل الموقع:',
    'Open the Settings app → Privacy & Security → Location Services, and turn Location Services on.': 'افتح تطبيق الإعدادات ← الخصوصية والأمن ← خدمات الموقع، وشغّل خدمات الموقع.',
    'In the same list, tap Safari Websites → pick “While Using the App” → turn on Precise Location.': 'في نفس القائمة، اضغط مواقع Safari الإلكترونية ← اختر «أثناء استخدام التطبيق» ← شغّل الموقع الدقيق.',
    'In the same list, tap Chrome → pick “While Using the App” → turn on Precise Location.': 'في نفس القائمة، اضغط Chrome ← اختر «أثناء استخدام التطبيق» ← شغّل الموقع الدقيق.',
    'Back in Safari, tap the aA button next to the web address → Website Settings → Location → Allow.': 'ارجع لـ Safari، واضغط زر aA جنب عنوان الموقع ← إعدادات موقع الويب ← الموقع ← سماح.',
    'Come back here and tap Try again.': 'ارجع هنا واضغط «حاول مرة ثانية».',
    'Swipe down from the top of the screen and turn Location on.': 'اسحب من أعلى الشاشة لتحت وشغّل الموقع.',
    'In Chrome, tap the icon left of the web address → Permissions → Location → Allow.': 'في Chrome، اضغط الأيقونة اللي يسار عنوان الموقع ← الأذونات ← الموقع ← سماح.',
    'Click the icon left of the web address → Location → Allow.': 'اضغط الأيقونة اللي يسار عنوان الموقع ← الموقع ← سماح.',
    '⚠️ You opened the game inside another app. Open it in Safari or Chrome instead (tap ⋯ → Open in browser).': '⚠️ فتحت اللعبة داخل تطبيق ثاني. افتحها في Safari أو Chrome (اضغط ⋯ ← فتح في المتصفح).',
    'iPads without a SIM card have no GPS — their location is only guessed from Wi-Fi, so they can’t draw a map by walking. Tap the corners on the map instead, or play with QR-code flags.': 'الآيباد اللي ما فيه شريحة ما فيه GPS — موقعه تقريبي من الواي فاي، فما يقدر يرسم الخريطة بالمشي. اضغط الزوايا على الخريطة بدالها، أو العب بأعلام QR.',
    '🔄 Try again': '🔄 حاول مرة ثانية',
    '✋ Tap corners on the map instead': '✋ اضغط الزوايا على الخريطة بدالها',
    'Find your place on the map (search it if you need to), then tap each corner of the play area. Drag a dot to fix it.': 'دوّر مكانك على الخريطة (ابحث عنه لو تحتاج)، وبعدين اضغط كل زاوية من منطقة اللعب. اسحب أي نقطة عشان تعدّلها.',
    'Fix it': 'صلّحه',
    'Zoomed in — keep tapping to zoom closer, or search your place. Then tap each corner.': 'كبّرنا الخريطة — اضغط مرة ثانية عشان تقرّب أكثر، أو ابحث عن مكانك. وبعدين اضغط كل زاوية.',
    'Location blocked — allow location access for this site': 'الموقع محظور — اسمح لهذا الموقع بالوصول لموقعك',
    'Can’t get your location right now': 'تعذّر تحديد موقعك الآن',
    '🎮 Test mode: use the arrows or keyboard to move.': '🎮 وضع التجربة: استخدم الأسهم أو لوحة المفاتيح للتحرك.',
    '📡 Finding your location…': '📡 جارٍ تحديد موقعك…',
    'Leave the game? Your land stays on the map.': 'تبي تطلع من اللعبة؟ أرضك بتبقى على الخريطة.',
    '🏁 Go! Find the flags and scan them!': '🏁 انطلق! دوّر على الأعلام وامسحها!',
    '🏁 The game has started — go grab land!': '🏁 بدأت اللعبة — يلّا خذ أراضي!',
    '📍 Tap the map to pick your starting land': '📍 اضغط على الخريطة لاختيار أرض البداية',
    'End the game for everyone?': 'إنهاء اللعبة للجميع؟',
    'Place not found': 'المكان غير موجود',
    // results & sharing
    'See the map': 'شوف الخريطة', 'See the flags': 'شوف الأعلام', '📸 Share recap': '📸 شارك الملخص',
    'Saving your progress…': 'جارٍ حفظ تقدمك…', 'It’s a tie!': 'تعادل!', 'Making picture…': 'جارٍ صنع الصورة…',
    '📸 Recap picture saved!': '📸 تم حفظ صورة الملخص!', 'Link copied!': 'تم نسخ الرابط!',
    '📨 Invite friends': '📨 ادعُ أصحابك', '📤 Share link': '📤 شارك الرابط', '📋 Copy link': '📋 انسخ الرابط',
    'Room codes have 5 characters': 'رمز الغرفة 5 خانات', 'Type the room code first, then tap Watch': 'اكتب رمز الغرفة أولاً ثم اضغط مشاهدة',
    // chat
    '💬 Room chat': '💬 دردشة الغرفة', 'Say something nice…': 'قل شيئًا لطيفًا…',
    'The host turned chat off. You can still send reactions.': 'المضيف أطفأ الدردشة. تقدر ترسل تفاعلات.',
    'The host turned chat off': 'المضيف أطفأ الدردشة', 'Slow down a little 🙂': 'شوي شوي 🙂',
    'No messages yet. Say hi! 👋': 'لا توجد رسائل بعد. سلّم! 👋',
    // install & account
    'Add to Home Screen': 'إضافة إلى الشاشة الرئيسية', 'Install app': 'تثبيت التطبيق', 'Add to Home screen': 'إضافة إلى الشاشة الرئيسية',
    '📲 Land Grab is installed!': '📲 تم تثبيت لاند جراب!',
    'The first time you open the app, sign in once more — it keeps its own login.': 'أول مرة تفتح التطبيق سجّل دخولك مرة ثانية — له تسجيل دخول خاص فيه.',
    'Your account was deleted. 👋': 'تم حذف حسابك. 👋',
    'Couldn’t load Google sign-in. Check your connection and reload.': 'تعذّر تحميل تسجيل الدخول بـ Google. تأكد من الاتصال وأعد التحميل.',
    'This website isn’t approved in Firebase yet (Authorized domains).': 'هذا الموقع غير مُعتمد في Firebase بعد (Authorized domains).',
    'Google sign-in isn’t turned on in Firebase yet.': 'تسجيل الدخول بـ Google غير مفعّل في Firebase بعد.',
    'Open this link in Safari or Chrome to sign in.': 'افتح الرابط في Safari أو Chrome لتسجيل الدخول.',
    'Use 3–16 letters, numbers or _': 'استخدم من 3 إلى 16 حرفًا إنجليزيًا أو رقمًا أو _',
    'That name is taken — try another': 'الاسم مأخوذ — جرّب اسمًا ثانيًا',
    // print page
    '🚩 Land Grab flags': '🚩 أعلام لاند جراب', '🖨️ Print': '🖨️ طباعة',
    'Print these, cut them out and hide them around your play area. Each one is a flag to capture!': 'اطبعها، قصّها، وخبّها حول منطقة اللعب. كل واحد منها علم للاستيلاء عليه!',
    'Land Grab flag': 'علم لاند جراب', 'Scan me in the Land Grab game': 'امسحني في لعبة لاند جراب',
    'Open this page from your game room (as the host).': 'افتح هذه الصفحة من غرفة اللعب (كمضيف).',
    'Could not load the flags.': 'تعذّر تحميل الأعلام.',
    // server messages
    'Something went wrong': 'صار خطأ ما', 'Not logged in': 'لم تسجّل الدخول', 'Wrong username or password': 'اسم المستخدم أو كلمة المرور غير صحيحة',
    'Username must be 3–16 letters, numbers or _': 'اسم المستخدم من 3 إلى 16 حرفًا إنجليزيًا أو رقمًا أو _',
    'Password must be at least 4 characters': 'كلمة المرور 4 خانات على الأقل', 'That username is taken': 'اسم المستخدم مأخوذ',
    'No room with that code': 'لا توجد غرفة بهذا الرمز', 'Room is full': 'الغرفة ممتلئة',
    'Could not create a room, try again': 'تعذّر إنشاء غرفة، حاول مرة ثانية',
    'Only the host can do that': 'فقط المضيف يقدر يسوي هذا', 'Go back to setup first': 'ارجع للإعداد أولاً',
    'Game already running': 'اللعبة شغّالة بالفعل', 'Not allowed right now': 'غير مسموح الآن',
    'Tap at least 3 corners on the map': 'اضغط 3 زوايا على الأقل على الخريطة',
    'Area is too small — make it bigger or use smaller land squares': 'المنطقة صغيرة جدًا — كبّرها أو استخدم مربعات أصغر',
    'Area is too big for this land size — pick bigger squares or a smaller area': 'المنطقة كبيرة على هذا الحجم — اختر مربعات أكبر أو منطقة أصغر',
    'Not the claiming phase': 'ليست مرحلة اختيار الأرض', 'Pick a spot inside the highlighted area': 'اختر مكانًا داخل المنطقة المضيئة',
    'Too close to someone else’s land': 'قريب جدًا من أرض لاعب ثاني', 'You are not in this room': 'أنت لست في هذه الغرفة',
    'This room isn’t using QR flags': 'هذه الغرفة لا تستخدم أعلام QR', 'That isn’t a Land Grab flag code': 'هذا ليس رمز علم من لاند جراب',
    'That flag is from a different game': 'هذا العلم من لعبة ثانية', 'That flag isn’t in this game': 'هذا العلم ليس في هذه اللعبة',
    'The game is over': 'انتهت اللعبة', 'The game hasn’t started yet': 'اللعبة لم تبدأ بعد',
    'Pick between 2 and 40 flags': 'اختر من 2 إلى 40 علمًا', 'Rename flags before the game starts': 'غيّر أسماء الأعلام قبل بداية اللعبة',
    'This isn’t a team game': 'هذه ليست لعبة فرق', 'You can’t switch teams during the game': 'لا تقدر تغيّر فريقك أثناء اللعبة',
    'Too many people are watching this room': 'عدد المشاهدين كبير جدًا', 'Only the host can print the flags': 'فقط المضيف يقدر يطبع الأعلام',
    'That player name belongs to someone else': 'اسم اللاعب هذا لشخص ثاني', 'Room closed': 'الغرفة مغلقة',
    'Video is too big (max 200 MB)': 'الفيديو كبير جدًا (الحد 200 ميجابايت)', 'Unsupported video type': 'نوع الفيديو غير مدعوم',
    'Only the host can upload': 'فقط المضيف يقدر يرفع', 'Server error': 'خطأ في الخادم',
    'The game database is not set up yet (Firestore rules)': 'قاعدة بيانات اللعبة غير مجهزة بعد (Firestore rules)',
    'Sign-in expired, please sign in again': 'انتهت الجلسة، سجّل دخولك مرة ثانية',
    // game events
    '🛡️ A shield appeared on the map!': '🛡️ ظهر درع على الخريطة!', '💣 A land bomb appeared on the map!': '💣 ظهرت قنبلة أرض على الخريطة!',
    // badges & challenges
    'First game': 'أول لعبة', 'Play your first game': 'العب أول لعبة', 'First win': 'أول فوز', 'Win a game': 'افز بلعبة',
    'Winner': 'فائز', 'Win 5 games': 'افز بـ 5 ألعاب', 'Champion': 'بطل', 'Win 25 games': 'افز بـ 25 لعبة',
    'Regular': 'لاعب دائم', 'Play 25 games': 'العب 25 لعبة', 'Sneaky': 'حرامي', 'Steal land or a flag': 'اسرق أرضًا أو علمًا',
    'Master thief': 'ملك السرقة', 'Steal 50 times': 'اسرق 50 مرة', 'Snip snip': 'قص قص', 'Cut someone’s trail': 'اقطع مسار لاعب',
    'Big loop': 'الدائرة الكبيرة', 'Capture 50+ squares in one loop': 'استولِ على 50+ مربعًا في دائرة واحدة',
    'Flag hunter': 'صياد الأعلام', 'Capture 20 QR flags': 'استولِ على 20 علم QR', 'Power player': 'صاحب القوى',
    'Grab 10 power-ups': 'التقط 10 قوى خارقة', 'Team player': 'لاعب الفريق', 'Win a team game': 'افز بلعبة فرق',
    'Play 2 games': 'العب لعبتين', 'Steal 3 times': 'اسرق 3 مرات', 'Grab 2 power-ups': 'التقط قوتين خارقتين',
    'Capture 5 QR flags': 'استولِ على 5 أعلام QR', 'Capture 50 land squares': 'استولِ على 50 مربع أرض',
    'Play a team game': 'العب لعبة فرق', 'Capture 20+ squares in one loop': 'استولِ على 20+ مربعًا في دائرة واحدة',
    '(you)': '(أنت)', 'offline': 'غير متصل', '📅 Today’s challenges': '📅 تحديات اليوم',
    'Go to the place you want to play, press Walk to draw and walk or run around its edge — your path draws the map. Or tap corners on the map.': 'روح للمكان اللي تبي تلعب فيه، اضغط امشِ لرسم الخريطة، وامشِ حول حدوده — مسارك يرسم الخريطة. أو اضغط الزوايا على الخريطة.',
    'Friends can scan this with their camera, or use the room code:': 'أصحابك يقدرون يمسحون هذا بالكاميرا، أو يستخدمون رمز الغرفة:',
    'Tap the Share button ⬆️ (in Chrome it’s at the top right, next to the address bar).': 'اضغط زر المشاركة ⬆️ (في Chrome تلقاه فوق يمين، جنب شريط العنوان).',
    'Tap the Share button ⬆️ (at the bottom of Safari, or the top on iPad).': 'اضغط زر المشاركة ⬆️ (تحت في Safari، أو فوق في الآيباد).',
    'Scroll down and tap Add to Home Screen.': 'انزل واضغط «إضافة إلى الشاشة الرئيسية».',
    'Tap Add. Land Grab now has its own icon!': 'اضغط «إضافة». صار للعبة أيقونة خاصة!',
    'Open your browser’s menu ⋮ (top right).': 'افتح قائمة المتصفح ⋮ (فوق يمين).',
    'Tap Install app or Add to Home screen.': 'اضغط «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».',
    'Confirm. Land Grab now has its own icon!': 'أكّد. صار للعبة أيقونة خاصة!',
    'Our Land Grab game! 🚩': 'لعبتنا في لاند جراب! 🚩',
    'if this keeps happening, open the link in Safari or Chrome.': 'إذا تكرر هذا، افتح الرابط في Safari أو Chrome.',
    'Sign-in failed': 'فشل تسجيل الدخول',
    // pause
    '⏸ Pause': '⏸ إيقاف مؤقت', '▶️ Resume': '▶️ استئناف', '⏸️ Game paused': '⏸️ اللعبة متوقفة مؤقتًا',
    'The timer is stopped. Nobody can capture land or flags until the game is back on.': 'المؤقت واقف. ما أحد يقدر ياخذ أراضي أو أعلام لين ترجع اللعبة.',
    'Waiting for the host to resume…': 'بانتظار المضيف عشان يكمّل اللعبة…',
    '⏸️ The host paused the game': '⏸️ المضيف أوقف اللعبة مؤقتًا', '▶️ The game is back on!': '▶️ رجعت اللعبة!',
    'The game is paused': 'اللعبة متوقفة مؤقتًا',
    // crown zone
    '👑 A crown zone appeared! Stand in it for 10 seconds to win it!': '👑 ظهرت منطقة التاج! وقّف فيها 10 ثوانٍ عشان تفوز فيها!',
    '👑 Nobody took the crown zone in time': '👑 ما أحد أخذ منطقة التاج في الوقت',
    // saved areas
    '⭐ Saved areas': '⭐ المناطق المحفوظة', 'Draw an area, then save it to reuse it next time.': 'ارسم منطقة، واحفظها عشان تستخدمها المرة الجاية.',
    '⭐ Save this area': '⭐ احفظ هذه المنطقة', 'Name this area (like “Our park”):': 'سمِّ هذه المنطقة (مثل «حديقتنا»):',
    'Delete': 'حذف',
    // running & badges
    'Runner': 'عدّاء', 'Run 1 km in total': 'اركض 1 كم بالمجموع', 'Marathon': 'ماراثون', 'Run 42 km in total': 'اركض 42 كم بالمجموع',
    'Crowned': 'المتوَّج', 'Win a crown zone': 'افز بمنطقة التاج', 'Run 500 m': 'اركض 500 م',
    // fun update
    '⚡ Quick round (3 minutes, power-ups come faster)': '⚡ جولة سريعة (3 دقائق، والقوى الخارقة تجي أسرع)',
    '🤖 Bots': '🤖 بوتات', 'Computer players that run, capture and steal.': 'لاعبين كمبيوتر يركضون ويستولون ويسرقون.',
    'Fewer bots': 'بوتات أقل', 'More bots': 'بوتات أكثر',
    '⚡ Power-ups & crown zones on the map': '⚡ قوى خارقة ومناطق تاج على الخريطة',
    '🖌️ A paint brush appeared on the map!': '🖌️ ظهرت فرشاة رسم على الخريطة!', '👻 A ghost potion appeared on the map!': '👻 ظهرت جرعة شبح على الخريطة!',
    'Bots only play GPS games': 'البوتات تلعب ألعاب الـ GPS فقط', 'Add bots before the game starts': 'أضف البوتات قبل بداية اللعبة',
    'Bronze': 'برونزي', 'Silver': 'فضي', 'Gold': 'ذهبي', 'Diamond': 'ماسي',
    'This week': 'هذا الأسبوع', 'All time': 'كل الأوقات', 'No games yet this week — be the first!': 'ما فيه ألعاب هذا الأسبوع — كن الأول!',
    'On fire': 'مشتعل', 'Get a x3 combo': 'حقق كومبو x3', 'Every day': 'كل يوم', 'Play 3 days in a row': 'العب 3 أيام ورا بعض',
  };

  // Rich sentences (with bold words) are translated as a whole (data-i18n-html in the page).
  const HTML = {
    howto1: '<b>المضيف</b> يحدد منطقة اللعب على الخريطة.',
    howto2: 'كل لاعب يضغط على الخريطة لاختيار <b>أرض البداية</b>.',
    howto3: 'اركض خارج أرضك في الواقع — الـ GPS في جوالك يرسم <b>مسارك</b>.',
    howto4: 'ارجع لأرضك — كل شي داخل الدائرة يصير لك، حتى أراضي أصحابك!',
    howto5: 'دوس على مسار لاعب ثاني عشان <b>تقطعه</b>. ✂️',
    howto6: 'اللي عنده أكثر أرض لما ينتهي الوقت يفوز.',
    nogps: 'ما عندك GPS (مثل آيباد واي فاي)؟ اختر <b>📷 أعلام QR</b> لما تنشئ اللعبة.',
    signinNote: 'اسمك وشخصيتك وانتصاراتك تنحفظ في حسابك. بتسجيل الدخول أنت توافق على <a href="/privacy.html">قواعد الخصوصية والأمان</a>.',
  };

  // Sentences with names and numbers.
  // Names inside Arabic sentences: isolate them so punctuation stays where it belongs.
  const N = (name) => '\u2068' + name + '\u2069';
  const PATTERNS = [
    [/^Hi, (.+)!$/, (m) => `أهلاً ${N(m[1])}!`],
    [/^🏆 (\d+) wins · (\d+) games$/, (m) => `🏆 ${m[1]} فوز · ${m[2]} لعبة`],
    [/^Lv (\d+)$/, (m) => `مستوى ${m[1]}`],
    [/^(\d+) \/ (\d+) XP$/, (m) => `${m[1]} / ${m[2]} نقطة خبرة`],
    [/^\+(\d+) XP$/, (m) => `+${m[1]} خبرة`],
    [/^(\d+)\/(\d+)$/, (m) => `${m[1]}/${m[2]}`],
    [/^(\w+) 🔒(\d+)$/, (m) => `${AR[m[1]] || m[1]} 🔒${m[2]}`],
    [/^🔒 Reach level (\d+) to unlock the (\w+)! Play games to earn XP\.$/, (m) => `🔒 وصّل للمستوى ${m[1]} عشان تفتح ${AR[m[2]] || m[2]}! العب عشان تجمع خبرة.`],
    [/^(\S+) (.+) — (.+?)( ✅)?$/u, (m) => (AR[m[2]] && AR[m[3]] ? `${m[1]} ${AR[m[2]]} — ${AR[m[3]]}${m[4] || ''}` : null)],
    [/^(\d+) min$/, (m) => `${m[1]} دقيقة`],
    [/^(\d+) m squares$/, (m) => `مربعات ${m[1]} م`],
    [/^(\d+) flags$/, (m) => `${m[1]} أعلام`],
    [/^· Level (\d+)$/, (m) => `· المستوى ${m[1]}`],
    [/^(\S+) New badge:$/u, (m) => `${m[1]} شارة جديدة:`],
    [/^— (.+)$/, (m) => (AR[m[1]] ? `— ${AR[m[1]]}` : null)],
    [/^📅 Challenge done:$/, () => '📅 تحدٍّ مكتمل:'],
    [/^🎁 Unlocked:$/, () => '🎁 تم فتح:'],
    [/^(pet|hat)! Try it on your avatar\.$/, (m) => `${m[1] === 'pet' ? '(حيوان أليف)' : '(قبعة)'}! جرّبه على شخصيتك.`],
    [/^(.+) is hiding (\d+) flags\. When the game starts, find them and tap 📷 Scan a flag\. Scan a friend’s flag to steal it!$/, (m) => `${m[1]} يخبّي ${m[2]} أعلام. لما تبدأ اللعبة، دوّر عليها واضغط 📷 امسح علمًا. امسح علم صاحبك عشان تسرقه!`],
    [/^Delete your Land Grab account "(.+)"\? Your name, avatar and wins will be erased\. This can’t be undone\.$/, (m) => `حذف حسابك ${N(m[1])} في لاند جراب؟ بينمسح اسمك وشخصيتك وانتصاراتك. لا يمكن التراجع.`],
    [/^Play free at (.+)$/, (m) => `العب مجانًا على ${m[1]}`],
    [/^(QR-flag hunt|Land battle) · (.+)$/, (m) => `${m[1] === 'QR-flag hunt' ? 'صيد أعلام QR' : 'معركة الأراضي'} · ${m[2]}`],
    [/^👑 (.+) wins!$/, (m) => `👑 فاز ${N(m[1])}!`],
    [/^(Red|Blue) (\d+)   ·   (Red|Blue) (\d+)$/, (m) => `${m[1] === 'Red' ? 'الأحمر' : 'الأزرق'} ${m[2]}   ·   ${m[3] === 'Red' ? 'الأحمر' : 'الأزرق'} ${m[4]}`],
    [/^Join my Land Grab game! Room code: (\w+)$/, (m) => `تعال العب معي لاند جراب! رمز الغرفة: ${m[1]}`],
    [/^(\d+) corners? — tap at least 3$/, (m) => `${m[1]} زوايا — اضغط 3 على الأقل`],
    [/^(\d+) corners · ~(.+)$/, (m) => `${m[1]} زوايا · ~${m[2]}`],
    [/^⏳ Waiting for (.+)$/, (m) => `⏳ بانتظار ${N(m[1])}`],
    [/^(.+) is highlighting the play area on the map\. Share the room code with more friends!$/, (m) => `${N(m[1])} يحدد منطقة اللعب على الخريطة. شارك رمز الغرفة مع أصحاب أكثر!`],
    [/^(.+) is setting up QR-code flags\. Share the room code with more friends!$/, (m) => `${N(m[1])} يجهّز أعلام QR. شارك رمز الغرفة مع أصحاب أكثر!`],
    [/^Waiting for (.+) to start the game…$/, (m) => `بانتظار ${N(m[1])} عشان يبدأ اللعبة…`],
    [/^Waiting for (.+) to start another round…$/, (m) => `بانتظار ${N(m[1])} عشان يبدأ جولة جديدة…`],
    [/^📺 Watching (\w+)$/, (m) => `📺 مشاهدة ${m[1]}`],
    [/^(.+) · (\d+) players?$/, (m) => `${AR[m[1]] || m[1]} · ${m[2]} لاعب`],
    [/^#(\d+) ⭐ (\d+) pts$/, (m) => `#${m[1]} ⭐ ${m[2]} نقاط`],
    [/^🔒 (\d+)s$/, (m) => `🔒 ${m[1]} ث`],
    [/^📡 GPS (locked|weak) \(±(\d+) m\)$/, (m) => `📡 GPS ${m[1] === 'locked' ? 'ممتاز' : 'ضعيف'} (±${m[2]} م)`],
    [/^GPS ±(\d+) m$/, (m) => `GPS ±${m[1]} م`],
    [/^(\d+(?:\.\d+)?) (k?m)$/, (m) => `${m[1]} ${m[2] === 'km' ? 'كم' : 'م'}`],
    [/^(\d+) (cells|points|flags)$/, (m) => `${m[1]} ${{ cells: 'مربع', points: 'نقطة', flags: 'علم' }[m[2]]}`],
    [/^(\d+) · (\d+)%$/, (m) => `${m[1]} · ${m[2]}%`],
    [/^(\d+) cells · (\d+)% of the map$/, (m) => `${m[1]} مربع · ${m[2]}% من الخريطة`],
    [/^(\d+) of (\d+) points$/, (m) => `${m[1]} من ${m[2]} نقطة`],
    [/^(.+) wins!$/, (m) => `${AR[m[1]] || N(m[1])} فاز!`],
    [/^\+(\d+) XP · Level (\d+)$/, (m) => `+${m[1]} خبرة · المستوى ${m[2]}`],
    [/^\+(\d+) XP · Level (\d+) ⬆️ Level up!$/, (m) => `+${m[1]} خبرة · المستوى ${m[2]} ⬆️ ارتفع مستواك!`],
    [/^⬆️ Level up!$/, () => '⬆️ ارتفع مستواك!'],
    [/^Level (\d+) · (\d+) wins$/, (m) => `المستوى ${m[1]} · ${m[2]} فوز`],
    [/^(\d+) XP$/, (m) => `${m[1]} خبرة`],
    [/^#(\d+) of (\d+)$/, (m) => `#${m[1]} من ${m[2]}`],
    [/^· (GPS|QR flags)(?: · (🔴|🔵) team)?$/, (m) => `· ${m[1] === 'GPS' ? 'GPS' : 'أعلام QR'}${m[2] ? ` · فريق ${m[2]}` : ''}`],
    [/^(.+) · score (\d+)$/, (m) => `${m[1]} · النتيجة ${m[2]}`],
    // server game events
    [/^(.+) captured (\d+) cells(?: \(stole (.+)\))?!$/, (m) => `${N(m[1])} استولى على ${m[2]} مربع${m[3] ? ` (سرق ${m[3].replace(/(\d+) from ([^,]+)/g, (x, n, who) => `${n} من ${N(who)}`).replace(/, /g, '، ')})` : ''}!`],
    [/^✂️ (.+) cut (.+)'s trail!$/, (m) => `✂️ ${N(m[1])} قطع مسار ${N(m[2])}!`],
    [/^🛡️ (\d+) squares were protected by a shield!$/, (m) => `🛡️ ${m[1]} مربع محمي بدرع!`],
    [/^🛡️ (.+) got a shield — their land and trail are safe for 60s!$/, (m) => `🛡️ ${N(m[1])} أخذ درعًا — أرضه ومساره بأمان لمدة 60 ثانية!`],
    [/^💣 (.+) used a land bomb and grabbed (\d+) squares!$/, (m) => `💣 ${N(m[1])} استخدم قنبلة أرض وأخذ ${m[2]} مربع!`],
    [/^⚔️ (?!You )(.+) stole (.+?)( ⭐)? from (.+)!$/, (m) => `⚔️ ${N(m[1])} سرق ${N(tr(m[2]))}${m[3] || ''} من ${N(m[4])}!`],
    [/^🚩 (?!You )(.+) captured (.+?)( ⭐)?!$/, (m) => `🚩 ${N(m[1])} استولى على ${N(tr(m[2]))}${m[3] || ''}!`],
    // scanning
    [/^🚩 You captured (.+)!$/, (m) => `🚩 استوليت على ${N(tr(m[1]))}!`],
    [/^⭐ Golden flag: (\d+) points!$/, (m) => `⭐ علم ذهبي: ${m[1]} نقاط!`],
    [/^⚔️ You stole (.+)!$/, (m) => `⚔️ سرقت ${N(tr(m[1]))}!`],
    [/^from (.+?)(?: · ⭐ (\d+) points)?$/, (m) => `من ${N(m[1])}${m[2] ? ` · ⭐ ${m[2]} نقاط` : ''}`],
    [/^🤝 Your team already has (.+)$/, (m) => `🤝 فريقك عنده ${N(tr(m[1]))} بالفعل`],
    [/^(.+) took it\. Find another one!$/, (m) => `${N(m[1])} أخذه. دوّر على واحد ثاني!`],
    [/^✅ (.+) is already yours$/, (m) => `✅ ${N(tr(m[1]))} لك بالفعل`],
    [/^🔒 (.+) is protected$/, (m) => `🔒 ${N(tr(m[1]))} محمي`],
    [/^(.+) just took it — try again in (\d+)s$/, (m) => `${N(m[1])} أخذه للتو — حاول بعد ${m[2]} ثانية`],
    [/^❌ (.+)$/, (m) => `❌ ${AR[m[1]] || m[1]}`],
    [/^(.+) — (.+)$/, (m) => (AR[m[2]] || /^(✅|🚩|⚔️|🔒|🤝)/.test(m[1]) ? `${tr(m[1])} — ${tr(m[2])}` : null)],
    [/^Flag (\d+)$/, (m) => `علم ${m[1]}`],
    [/^👑 (.+) won the crown zone!$/, (m) => `👑 ${N(m[1])} فاز بمنطقة التاج!`],
    [/^🖌️ (.+) got a paint brush — every square they step on is theirs for 20s!$/, (m) => `🖌️ ${N(m[1])} أخذ فرشاة رسم — كل مربع يدوس عليه يصير له لمدة 20 ثانية!`],
    [/^👻 (.+) turned into a ghost — their trail is invisible for 45s!$/, (m) => `👻 ${N(m[1])} صار شبح — مساره مخفي لمدة 45 ثانية!`],
    [/^🔥 COMBO x(\d+)!$/, (m) => `🔥 كومبو x${m[1]}!`],
    [/^🔥 (.+) COMBO x(\d+)!$/, (m) => `🔥 ${N(m[1])} كومبو x${m[2]}!`],
    [/^🔥 (\d+)-day streak$/, (m) => `🔥 ${m[1]} أيام ورا بعض`],
    [/^🔥 (\d+)-day streak! \+(\d+) XP$/, (m) => `🔥 ${m[1]} أيام ورا بعض! +${m[2]} خبرة`],
    [/^(\S+) New rank:$/u, (m) => `${m[1]} رتبة جديدة:`],
    [/^(🥉|🥈|🥇|💎) (Bronze|Silver|Gold|Diamond)$/u, (m) => `${m[1]} ${AR[m[2]]}`],
    [/^(🥉|🥈|🥇|💎) Level (\d+) · (\d+) wins$/u, (m) => `${m[1]} المستوى ${m[2]} · ${m[3]} فوز`],
    [/^Too many corners \(the most is (\d+)\)$/, (m) => `زوايا كثيرة (الحد ${m[1]})`],
    [/^You: (\d+)\/(\d+) s$/, (m) => `أنت: ${m[1]}/${m[2]} ث`],
    [/^(\d+)s$/, (m) => `${m[1]} ث`],
    [/^⏸ (\d+:\d+)$/, (m) => `⏸ ${m[1]}`],
    [/^🏃 You ran (.+)!$/, (m) => `🏃 ركضت ${tr(m[1])}!`],
    [/^🏃 (.+)$/, (m) => (/^[\d.]+ k?m$/.test(m[1]) ? `🏃 ${tr(m[1])}` : null)],
    [/^· 🏃 (.+)$/, (m) => `· 🏃 ${tr(m[1])}`],
    [/^⭐ Saved “(.+)”!$/, (m) => `⭐ تم حفظ «${N(m[1])}»!`],
    [/^Loaded “(.+)” — tap Preview in 3D & confirm\.$/, (m) => `تم تحميل «${N(m[1])}» — اضغط معاينة ثلاثية الأبعاد وتأكيد.`],
    [/^Delete the saved area “(.+)”\?$/, (m) => `حذف المنطقة المحفوظة «${N(m[1])}»؟`],
    [/^Code: (\w+)$/, (m) => `الرمز: ${m[1]}`],
    [/^#(\d+)$/, (m) => `#${m[1]}`],
    // recording & location
    [/^📍 (\d+) corners? saved\. Walk to the next corner and tap Corner here\.$/, (m) => `📍 تم حفظ ${m[1]} زاوية. امشِ للزاوية الجاية واضغط زاوية هنا.`],
    [/^📍 (\d+) corners — walk to the next corner, or tap Finish map when you’ve done them all\.$/, (m) => `📍 ${m[1]} زوايا — امشِ للزاوية الجاية، أو اضغط إنهاء الخريطة إذا خلصت.`],
    [/^Keep going… (\d+) m back to where you started\.$/, (m) => `كمّل… باقي ${m[1]} م لنقطة البداية.`],
    [/^⚠️ This device’s location is too rough \(±(\d+) m\)\. iPads without a SIM and laptops have no GPS — use a phone\.$/, (m) => `⚠️ موقع هذا الجهاز غير دقيق (±${m[1]} م). الآيباد بدون شريحة واللابتوب ما فيها GPS — استخدم جوال.`],
    [/^⚠️ Location is rough here \(±(\d+) m\) — this corner may be off\.$/, (m) => `⚠️ الموقع غير دقيق هنا (±${m[1]} م) — يمكن الزاوية مو مضبوطة.`],
    [/^Your device’s location was too rough \(around ±(\d+) m\), so the map couldn’t be drawn\. Try with a phone outdoors, or tap corners on the map instead\.$/, (m) => `موقع جهازك كان غير دقيق (حوالي ±${m[1]} م)، فما قدرنا نرسم الخريطة. جرّب بجوال في مكان مفتوح، أو اضغط الزوايا على الخريطة.`],
    [/^Only (\d+) m was drawn — walk all the way around the area \(at least 30 m\)\.$/, (m) => `انرسم ${m[1]} م فقط — امشِ حول المنطقة كاملة (30 م على الأقل).`],
    [/^You finished (\d+) m from the start, so the ends were joined with a straight line\.$/, (m) => `خلصت على بعد ${m[1]} م من البداية، فوصلنا الطرفين بخط مستقيم.`],
    [/^📡 This device only knows roughly where you are \(±(\d+) m\) — you’re somewhere inside the blue circle\. Phones with GPS are much more exact\.$/, (m) => `📡 هذا الجهاز يعرف موقعك تقريبًا فقط (±${m[1]} م) — أنت في مكان ما داخل الدائرة الزرقاء. الجوالات اللي فيها GPS أدق بكثير.`],
    [/^📐 (.+) m² · 🏃 (.+) around$/, (m) => `📐 ${m[1]} م² · 🏃 ${m[2].replace(' km', ' كم').replace(' m', ' م')} محيطها`],
    [/^📐 (.+) km² · 🏃 (.+) around$/, (m) => `📐 ${m[1]} كم² · 🏃 ${m[2].replace(' km', ' كم').replace(' m', ' م')} محيطها`],
    [/^📹 Uploading your recording \((.+) MB\)…$/, (m) => `📹 جارٍ رفع تسجيلك (${m[1]} ميجابايت)…`],
    [/^📹 The recording is too long to share \(max (\d+) MB\), but your area is saved\.$/, (m) => `📹 التسجيل طويل على المشاركة (الحد ${m[1]} ميجابايت)، لكن منطقتك محفوظة.`],
    [/^Couldn’t upload the video: (.+)$/, (m) => `تعذّر رفع الفيديو: ${AR[m[1]] || m[1]}`],
    [/^Recorded by (.+) while mapping the area\.$/, (m) => `صوّره ${N(m[1])} أثناء رسم المنطقة.`],
    [/^Couldn’t make the picture: (.+)$/, (m) => `تعذّر صنع الصورة: ${m[1]}`],
    [/^Couldn’t delete the account: (.+)$/, (m) => `تعذّر حذف الحساب: ${m[1]}`],
  ];

  function tr(text) {
    if (lang !== 'ar' || !text) return text;
    const lead = text.match(/^\s*/)[0], trail = text.match(/\s*$/)[0];
    const core = text.trim();
    if (!core) return text;
    if (Object.prototype.hasOwnProperty.call(AR, core)) return lead + AR[core] + trail;
    for (const [re, fn] of PATTERNS) {
      const m = core.match(re);
      if (m) { const out = fn(m); if (out) return lead + out + trail; }
    }
    return text;
  }

  // Explicit translation for code: t('Hello {name}', { name })
  function t(text, vars) {
    let out = tr(text);
    if (vars) out = out.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));
    return out;
  }

  const SKIP = 'script,style,textarea,input,svg,.notranslate,[data-no-i18n]';
  const ATTRS = ['placeholder', 'title', 'aria-label'];

  // Remember what we wrote, so our own change is never translated again (no loops).
  const written = new WeakMap();
  function translateNode(node) {
    if (lang !== 'ar') return;
    if (node.nodeType === 3) {
      const p = node.parentElement;
      if (!p || p.closest(SKIP)) return;
      if (written.get(node) === node.nodeValue || /[\u2068\u2069]/.test(node.nodeValue)) return;
      const out = tr(node.nodeValue);
      if (out !== node.nodeValue) { node.nodeValue = out; written.set(node, out); }
      return;
    }
    if (node.nodeType !== 1 || node.closest(SKIP.replace('input,', ''))) {
      if (node.nodeType === 1 && node.matches && node.matches('input,textarea')) translateAttrs(node);
      return;
    }
    if (node.dataset && node.dataset.i18nHtml && HTML[node.dataset.i18nHtml]) { node.innerHTML = HTML[node.dataset.i18nHtml]; return; }
    translateAttrs(node);
    node.querySelectorAll('[data-i18n-html]').forEach((el) => { if (HTML[el.dataset.i18nHtml]) el.innerHTML = HTML[el.dataset.i18nHtml]; });
    node.querySelectorAll('input,textarea,[title],[aria-label]').forEach(translateAttrs);
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    texts.forEach(translateNode);
  }
  function translateAttrs(el) {
    for (const a of ATTRS) {
      const v = el.getAttribute && el.getAttribute(a);
      if (v && !/[\u0600-\u06ff]/.test(v)) { const out = tr(v); if (out !== v) el.setAttribute(a, out); }
    }
  }

  function start() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-lang-toggle]').forEach((b) => {
      b.textContent = lang === 'ar' ? 'English' : 'العربية';
      b.classList.add('notranslate');
      b.onclick = () => set(lang === 'ar' ? 'en' : 'ar');
    });
    if (lang !== 'ar') return;
    translateNode(document.body);
    new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'characterData') translateNode(m.target);
        else if (m.type === 'attributes') translateAttrs(m.target);
        else m.addedNodes.forEach(translateNode);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  function set(l) {
    try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
    location.reload();
  }

  // Native confirm() boxes can't be watched, so translate their text here.
  const nativeConfirm = root.confirm.bind(root);
  root.confirm = (msg) => nativeConfirm(tr(String(msg)));

  root.I18N = { get lang() { return lang; }, set, t, tr, start };
  root.t = t;
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})(this);
