# مطعمي — SHAHINO AI Restaurant SaaS

منصة SaaS متعددة المطاعم للمنيو الرقمي والطلبات عبر WhatsApp والاشتراكات اليدوية.

## التقنيات
React + TypeScript + Vite + React Router + Firebase Auth/Firestore/Storage/Functions/FCM/Hosting + Capacitor Android.

## التشغيل محليًا
1. `npm install`
2. انسخ `.env.example` إلى `.env` واملأ بيانات Firebase Web App.
3. `npm run dev`
4. اختبارات الوحدة: `npm test`
5. بناء الويب: `npm run build`

## إعداد Firebase
1. أنشئ مشروع Firebase جديدًا باسم مطعمي.
2. فعّل Authentication ثم Email/Password.
3. أنشئ Firestore وStorage.
4. فعّل Cloud Functions وFCM. نشر Functions يتطلب خطة Blaze عادة.
5. أنشئ Web App وانسخ الإعدادات إلى `.env`.
6. انشر القواعد والفهارس: `firebase deploy --only firestore:rules,firestore:indexes,storage`
7. انشر الدوال: `cd functions && npm install && npm run build && firebase deploy --only functions`
8. أنشئ حساب المالك: ضع ملف Service Account خارج Git، ثم:
   `GOOGLE_APPLICATION_CREDENTIALS=/path/service-account.json OWNER_EMAIL=... OWNER_PASSWORD=... node scripts/bootstrap-owner.mjs`
9. سجّل الدخول كمالك، ثم من صفحة الباقات اضغط إنشاء الباقات الافتراضية، وبعدها أضف أول مطعم.

## الأمان
- لا توجد مفاتيح Admin SDK في الواجهة أو Android.
- إنشاء المطاعم والمستخدمين وتفعيل الاشتراكات وإنشاء الطلبات يتم عبر Cloud Functions.
- Firestore Rules تعزل كل مطعم عبر `restaurantId` والدور والصلاحيات.
- الطلب يعيد حساب الأسعار من قاعدة البيانات داخل Cloud Function ولا يعتمد على إجمالي المتصفح.
- إثباتات الدفع في Storage محمية بقواعد حجم ونوع وملكية المطعم.

## Android
1. `npm run build`
2. `npx cap add android` مرة واحدة عند إنشاء مشروع Android.
3. `npx cap sync android`
4. افتح `android` في Android Studio أو ابنِ عبر Gradle بعد تثبيت JDK وAndroid SDK.
5. APK: `./gradlew assembleDebug` أو `assembleRelease` بعد إعداد التوقيع.
6. AAB: `./gradlew bundleRelease`.
7. أنشئ Keystore واحفظه خارج Git، وأضف بيانات التوقيع محليًا فقط.

## العمل من الهاتف
- استخدم GitHub Mobile أو المتصفح لمراجعة الملفات وطلبات السحب.
- استخدم Firebase Console من المتصفح لتفعيل الخدمات ومراجعة البيانات.
- في Termux: ثبّت Node وGit، استنسخ المستودع، شغّل `npm install` ثم `npm run build`. بناء Android الكامل يحتاج JDK وAndroid SDK وقد يكون ثقيلًا على الهاتف؛ استخدم Android Studio أو خدمة CI عند الحاجة.

## ملاحظة تشغيلية
لا تدّعِ جاهزية النشر قبل إنشاء مشروع Firebase الحقيقي، نشر القواعد والدوال، إنشاء المالك، واختبار تسجيل الدخول والطلب والدفع على بيانات حقيقية.
