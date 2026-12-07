// Tiny translation layer: English (LTR) and Persian (RTL).

const dict = {
  en: {
    'tab.generator': 'Generator',
    'tab.vault': 'Vault',
    'lock': 'Lock',
    'settings': 'Settings',
    'lang.other': 'فارسی',
    'busy': 'Working…',
    'close': 'Close',
    'footer.note': 'Everything stays on this device. Nothing is sent anywhere.',
    'err.unsupported':
      "This browser can't run the encryption VaultKeeper needs. Use a current version of Chrome, Edge, Firefox or Safari, and open the app over HTTPS.",

    'setup.title': 'Create your vault',
    'setup.intro':
      "Choose one master password. It encrypts everything on this device, and it can't be recovered if you forget it.",
    'field.masterPassword': 'Master password',
    'field.confirmPassword': 'Confirm master password',
    'setup.hint': 'At least 12 characters. A few random words works well.',
    'setup.submit': 'Create vault',
    'setup.import': 'Restore from a backup',
    'strength.0': 'Weak',
    'strength.1': 'Fair',
    'strength.2': 'Good',
    'strength.3': 'Strong',
    'err.tooShort': 'Use at least 12 characters.',
    'err.mismatch': "The two passwords don't match.",

    'unlock.title': 'Unlock your vault',
    'unlock.submit': 'Unlock',
    'unlock.reset': 'Erase vault and start over',
    'err.wrongPassword': 'Wrong master password.',
    'err.corrupt': 'The saved vault is damaged. Restore it from a backup.',
    'confirm.erase': "Erase every saved password on this device? This can't be undone.",
    'notice.locked': 'Vault locked after {min} minutes without activity.',

    'gen.title': 'Password generator',
    'gen.length': 'Length',
    'gen.lower': 'Lowercase',
    'gen.upper': 'Uppercase',
    'gen.digits': 'Numbers',
    'gen.symbols': 'Symbols',
    'gen.ambiguous': 'Skip look-alike characters',
    'gen.regenerate': 'Generate new',
    'gen.copy': 'Copy',
    'gen.save': 'Save to vault',
    'gen.entropy': '{bits} bits of entropy',
    'err.noType': 'Pick at least one character type.',
    'gen.mode': 'Type',
    'gen.mode.password': 'Password',
    'gen.mode.phrase': 'Passphrase',
    'phrase.words': 'Words',
    'phrase.separator': 'Separator',
    'sep.hyphen': 'Hyphen',
    'sep.space': 'Space',
    'sep.dot': 'Dot',
    'sep.none': 'None',
    'phrase.capitalize': 'Capitalize each word',
    'phrase.number': 'Add a number',
    'setup.suggest': 'Suggest a passphrase',
    'setup.suggest.note': 'Write this down and keep it somewhere safe before you continue. It can’t be recovered.',
    'banner.never': 'You haven’t backed up your vault yet. If this browser’s data is cleared, your passwords are lost.',
    'banner.old': 'Your last backup was {days} days ago. Download a new one to keep your recent changes.',
    'banner.download': 'Download backup',
    'banner.later': 'Remind me later',
    'settings.lastBackup': 'Last backup: {date}',
    'settings.noBackup': 'No backup yet.',
    'settings.persist.yes': 'Your browser has agreed not to delete this vault on its own.',
    'settings.persist.no': 'Your browser may delete this vault if it runs low on space. Keep a backup.',
    'csv.title': 'Import from another password manager',
    'csv.note':
      'Works with CSV files exported from Chrome, Edge, Firefox, Bitwarden, LastPass, 1Password and KeePass. The file holds your passwords as plain text, so delete it after importing.',
    'csv.file': 'CSV file',
    'csv.submit': 'Import',
    'csv.result': 'Imported: {added}. Already in your vault: {dup}. Rows without a password: {skipped}.',
    'err.csv': 'That file has no password column. The first row should name the columns, for example name, username, password.',
    'err.csvBig': 'That file is too large to import.',
    'err.csvNone': 'No new passwords found in that file.',

    'vault.search': 'Search',
    'vault.add': 'Add password',
    'vault.empty.title': 'No passwords yet',
    'vault.empty.body': 'Add one here, or generate a new password and save it.',
    'vault.noMatch': 'Nothing matches “{q}”.',
    'copy.password': 'Copy password',
    'copy.username': 'Copy username',

    'entry.new': 'New password',
    'entry.edit': 'Edit password',
    'entry.title': 'Name',
    'entry.username': 'Username or email',
    'entry.password': 'Password',
    'entry.url': 'Website',
    'entry.notes': 'Notes',
    'entry.show': 'Show',
    'entry.hide': 'Hide',
    'entry.generate': 'Generate',
    'entry.saveNew': 'Save password',
    'entry.saveEdit': 'Save changes',
    'entry.cancel': 'Cancel',
    'entry.delete': 'Delete',
    'err.required': 'Enter a name and a password.',
    'confirm.delete': 'Delete “{name}”? This can’t be undone.',

    'toast.copied': 'Copied.',
    'toast.copiedClear': 'Copied. It clears from the clipboard in 30 seconds.',
    'toast.saved': 'Saved.',
    'toast.deleted': 'Deleted.',
    'toast.changed': 'Master password changed.',
    'err.copyFailed': 'Couldn’t copy. Allow clipboard access for this site and try again.',
    'err.saveFailed': 'Couldn’t save. Your browser storage may be full or blocked.',

    'settings.title': 'Settings',
    'settings.autolock': 'Lock automatically after',
    'settings.minutes': '{n} min',
    'settings.clipboard': 'Clear copied passwords after 30 seconds',
    'settings.backup': 'Backup',
    'settings.backup.note':
      'The backup file is encrypted with your master password. Keep a copy somewhere safe: clearing browser data deletes the vault.',
    'settings.export': 'Download backup',
    'settings.import': 'Restore from backup',
    'import.file': 'Backup file',
    'import.password': 'Master password of that backup',
    'import.submit': 'Restore',
    'import.merged': 'Added {n} passwords from the backup.',
    'err.badFile': "That file isn't a VaultKeeper backup.",
    'err.chooseFile': 'Choose a backup file first.',
    'settings.change': 'Change master password',
    'field.currentPassword': 'Current master password',
    'field.newPassword': 'New master password',
    'settings.change.submit': 'Change password',
    'settings.danger': 'Erase everything',
    'settings.erase': 'Erase vault from this device',
  },

  fa: {
    'tab.generator': 'مولد رمز',
    'tab.vault': 'گاوصندوق',
    'lock': 'قفل',
    'settings': 'تنظیمات',
    'lang.other': 'English',
    'busy': 'در حال انجام…',
    'close': 'بستن',
    'footer.note': 'همه‌چیز روی همین دستگاه می‌ماند و جایی ارسال نمی‌شود.',
    'err.unsupported':
      'این مرورگر از رمزنگاری موردنیاز VaultKeeper پشتیبانی نمی‌کند. از نسخه‌ی جدید Chrome، Edge، Firefox یا Safari استفاده کن و برنامه را با HTTPS باز کن.',

    'setup.title': 'گاوصندوق خودت را بساز',
    'setup.intro':
      'یک رمز اصلی انتخاب کن. همه‌چیز روی همین دستگاه با آن رمزنگاری می‌شود و اگر فراموشش کنی، بازیابی‌اش ممکن نیست.',
    'field.masterPassword': 'رمز اصلی',
    'field.confirmPassword': 'تکرار رمز اصلی',
    'setup.hint': 'حداقل ۱۲ نویسه. چند کلمه‌ی تصادفی انتخاب خوبی است.',
    'setup.submit': 'ساخت گاوصندوق',
    'setup.import': 'بازیابی از فایل پشتیبان',
    'strength.0': 'ضعیف',
    'strength.1': 'متوسط',
    'strength.2': 'خوب',
    'strength.3': 'قوی',
    'err.tooShort': 'حداقل ۱۲ نویسه وارد کن.',
    'err.mismatch': 'دو رمز یکسان نیستند.',

    'unlock.title': 'باز کردن گاوصندوق',
    'unlock.submit': 'باز کردن',
    'unlock.reset': 'پاک کردن گاوصندوق و شروع دوباره',
    'err.wrongPassword': 'رمز اصلی اشتباه است.',
    'err.corrupt': 'گاوصندوق ذخیره‌شده آسیب دیده است. آن را از یک فایل پشتیبان بازیابی کن.',
    'confirm.erase': 'همه‌ی رمزهای ذخیره‌شده روی این دستگاه پاک شود؟ این کار برگشت‌پذیر نیست.',
    'notice.locked': 'گاوصندوق بعد از {min} دقیقه بی‌فعالیتی قفل شد.',

    'gen.title': 'مولد رمز',
    'gen.length': 'طول',
    'gen.lower': 'حروف کوچک',
    'gen.upper': 'حروف بزرگ',
    'gen.digits': 'اعداد',
    'gen.symbols': 'نمادها',
    'gen.ambiguous': 'حذف نویسه‌های شبیه هم',
    'gen.regenerate': 'تولید رمز جدید',
    'gen.copy': 'کپی',
    'gen.save': 'ذخیره در گاوصندوق',
    'gen.entropy': '{bits} بیت آنتروپی',
    'err.noType': 'حداقل یک نوع نویسه انتخاب کن.',
    'gen.mode': 'نوع',
    'gen.mode.password': 'رمز تصادفی',
    'gen.mode.phrase': 'عبارت عبور',
    'phrase.words': 'تعداد کلمه',
    'phrase.separator': 'جداکننده',
    'sep.hyphen': 'خط تیره',
    'sep.space': 'فاصله',
    'sep.dot': 'نقطه',
    'sep.none': 'بدون جداکننده',
    'phrase.capitalize': 'حرف اول هر کلمه بزرگ',
    'phrase.number': 'افزودن یک عدد',
    'setup.suggest': 'پیشنهاد یک عبارت عبور',
    'setup.suggest.note': 'پیش از ادامه، این را یادداشت کن و جای امنی نگه دار. بازیابی‌اش ممکن نیست.',
    'banner.never': 'هنوز از گاوصندوقت پشتیبان نگرفته‌ای. اگر اطلاعات این مرورگر پاک شود، رمزهایت از بین می‌رود.',
    'banner.old': 'آخرین پشتیبانت {days} روز پیش بوده. یک پشتیبان تازه بگیر تا تغییرات اخیرت حفظ شود.',
    'banner.download': 'دانلود پشتیبان',
    'banner.later': 'بعداً یادآوری کن',
    'settings.lastBackup': 'آخرین پشتیبان: {date}',
    'settings.noBackup': 'هنوز پشتیبانی گرفته نشده.',
    'settings.persist.yes': 'مرورگر پذیرفته که این گاوصندوق را خودش پاک نکند.',
    'settings.persist.no': 'اگر جای مرورگر کم شود، ممکن است این گاوصندوق پاک شود. پشتیبان نگه دار.',
    'csv.title': 'وارد کردن از مدیر رمز دیگر',
    'csv.note':
      'با فایل CSV خروجی Chrome، Edge، Firefox، Bitwarden، LastPass، 1Password و KeePass کار می‌کند. این فایل رمزهایت را به‌صورت متن ساده نگه می‌دارد، پس بعد از وارد کردن حذفش کن.',
    'csv.file': 'فایل CSV',
    'csv.submit': 'وارد کردن',
    'csv.result': '{added} رمز وارد شد. {dup} مورد تکراری و {skipped} ردیف بدون رمز نادیده گرفته شد.',
    'err.csv': 'این فایل ستون رمز عبور ندارد. ردیف اول باید نام ستون‌ها باشد، مثلاً name و username و password.',
    'err.csvBig': 'این فایل برای وارد کردن بیش از حد بزرگ است.',
    'err.csvNone': 'رمز تازه‌ای در این فایل پیدا نشد.',

    'vault.search': 'جستجو',
    'vault.add': 'افزودن رمز',
    'vault.empty.title': 'هنوز رمزی ذخیره نکرده‌ای',
    'vault.empty.body': 'یکی را اینجا اضافه کن، یا یک رمز تازه بساز و ذخیره‌اش کن.',
    'vault.noMatch': 'چیزی برای «{q}» پیدا نشد.',
    'copy.password': 'کپی رمز',
    'copy.username': 'کپی نام کاربری',

    'entry.new': 'رمز جدید',
    'entry.edit': 'ویرایش رمز',
    'entry.title': 'نام',
    'entry.username': 'نام کاربری یا ایمیل',
    'entry.password': 'رمز عبور',
    'entry.url': 'وب‌سایت',
    'entry.notes': 'یادداشت',
    'entry.show': 'نمایش',
    'entry.hide': 'پنهان',
    'entry.generate': 'تولید',
    'entry.saveNew': 'ذخیره رمز',
    'entry.saveEdit': 'ذخیره تغییرات',
    'entry.cancel': 'انصراف',
    'entry.delete': 'حذف',
    'err.required': 'یک نام و یک رمز عبور وارد کن.',
    'confirm.delete': '«{name}» حذف شود؟ این کار برگشت‌پذیر نیست.',

    'toast.copied': 'کپی شد.',
    'toast.copiedClear': 'کپی شد. ۳۰ ثانیه‌ی دیگر از کلیپ‌بورد پاک می‌شود.',
    'toast.saved': 'ذخیره شد.',
    'toast.deleted': 'حذف شد.',
    'toast.changed': 'رمز اصلی تغییر کرد.',
    'err.copyFailed': 'کپی نشد. دسترسی کلیپ‌بورد را برای این سایت مجاز کن و دوباره امتحان کن.',
    'err.saveFailed': 'ذخیره نشد. حافظه‌ی مرورگر ممکن است پر یا مسدود باشد.',

    'settings.title': 'تنظیمات',
    'settings.autolock': 'قفل خودکار بعد از',
    'settings.minutes': '{n} دقیقه',
    'settings.clipboard': 'پاک کردن رمزهای کپی‌شده بعد از ۳۰ ثانیه',
    'settings.backup': 'پشتیبان‌گیری',
    'settings.backup.note':
      'فایل پشتیبان با رمز اصلی تو رمزنگاری می‌شود. یک نسخه از آن را جای امن نگه دار، چون پاک کردن اطلاعات مرورگر، گاوصندوق را هم پاک می‌کند.',
    'settings.export': 'دانلود فایل پشتیبان',
    'settings.import': 'بازیابی از فایل پشتیبان',
    'import.file': 'فایل پشتیبان',
    'import.password': 'رمز اصلی همان فایل پشتیبان',
    'import.submit': 'بازیابی',
    'import.merged': '{n} رمز از فایل پشتیبان اضافه شد.',
    'err.badFile': 'این فایل، پشتیبان VaultKeeper نیست.',
    'err.chooseFile': 'اول یک فایل پشتیبان انتخاب کن.',
    'settings.change': 'تغییر رمز اصلی',
    'field.currentPassword': 'رمز اصلی فعلی',
    'field.newPassword': 'رمز اصلی جدید',
    'settings.change.submit': 'تغییر رمز',
    'settings.danger': 'پاک کردن همه‌چیز',
    'settings.erase': 'پاک کردن گاوصندوق از این دستگاه',
  },
};

let lang = 'en';

export function getLang() {
  return lang;
}

export function detectLang() {
  const nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'en';
  return nav.toLowerCase().startsWith('fa') ? 'fa' : 'en';
}

export function setLang(next) {
  lang = next === 'fa' ? 'fa' : 'en';
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
}

function formatValue(v) {
  if (typeof v === 'number') {
    return v.toLocaleString(lang === 'fa' ? 'fa-IR' : 'en-US', { useGrouping: false });
  }
  return String(v);
}

export function t(key, vars = {}) {
  const s = dict[lang][key] ?? dict.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? formatValue(vars[k]) : ''));
}

/** Fill every element marked with data-i18n, data-i18n-placeholder or data-i18n-label. */
export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder));
  });
  root.querySelectorAll('[data-i18n-label]').forEach((el) => {
    el.setAttribute('aria-label', t(el.dataset.i18nLabel));
  });
}
