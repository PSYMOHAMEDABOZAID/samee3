// «دروس مختصرة» — data-driven section.
// To publish an episode: paste its YouTube video ID into `youtubeId` below.
// To add a whole new lesson later: append one object to SHORT_LESSONS.
// Progress + certificates are stored per lesson slug on the user's device.

export interface ShortLessonEpisode {
  n: number
  title: string
  /** YouTube video ID. Empty string = not published yet («قريبًا»). */
  youtubeId: string
}

export interface ShortLesson {
  slug: string
  title: string
  titleEn: string
  subtitle: string
  description: string
  /** Credit line shown on the lesson page (original series / book / sources). */
  credit: string
  originalUrl?: string
  /** YouTube playlist of this summarized series itself (rendered as a link, never raw in description text). */
  summaryUrl?: string
  /** Downloadable scientific material (e.g. MediaFire PDF). */
  materialUrl?: string
  materialLabel?: string
  episodes: ShortLessonEpisode[]
}

const seeraTitles = [
  'لماذا السيرة؟ والبداية الإبراهيمية',
  'النسب الشريف وعالم ينتظر النور',
  'مولد الهدى وصناعة الله لنبيه',
  'الزواج المبارك والكون يستعد',
  'بدء الوحي والدعوة السرية',
  'الجهر بالدعوة وهجرتا الحبشة',
  'حمزة وعمر… ثم عام الحزن',
  'الطائف والإسراء، ووصف الحبيب',
  'بيعتا العقبة: بذرة الدولة',
  'الهجرة: الصحبة والنجاة',
  'المدينة تشرق: المسجد والأذان والمؤاخاة',
  'بدء الغزوات والاستعداد لبدر',
  'بدر الكبرى وأبطال فوق الخيال',
  'بنو قينقاع ومقدمات أُحد',
  'أُحد: النصر ثم أصعب اللحظات',
  'حمراء الأسد والرجيع وبئر معونة وبنو النضير',
  'الخندق: الفكرة الذهبية والحرب النفسية',
  'بنو قريظة وحادثة الإفك',
  'دروس الإفك والحديبية',
  'رسائل إلى الملوك وغزوة ذي قرد',
  'خيبر وعمرة القضاء',
  'مؤتة وفتح مكة الأعظم',
  'إسلام قريش وحنين والطائف',
  'تبوك وتوبة كعب بن مالك',
  'حجة الوداع والرفيق الأعلى',
]

const sunanTitles = [
  'إزالة الأذى من الطريق',
  'إفشاء السلام بين المسلمين',
  'إهداء الطعام إلى الجار',
  'الاستئذان ثلاثًا',
  'إفشاء السلام وفضله',
  'الاجتماع على الطعام',
  'الاعتكاف',
  'إصلاح ذات البين',
  'التبسم والبشاشة',
  'التبكير للجمعة',
  'التزاور في الله',
  'الدعاء عند الإفطار',
  'تحصين النفس والأولاد بالأذكار',
  'السواك',
  'الوضوء والذكر قبل النوم',
  'تسوية الصفوف في الصلاة',
  'الدعاء عند الاستيقاظ من الليل',
  'معاونة الأهل في البيت',
  'ركعتان بعد الوضوء',
  'دعاء ركوب الدابة',
  'كفارة المجلس',
  'السنن الرواتب',
  'دعاء الخروج من البيت',
  'صلاة الجنازة وتشييعها',
  'كتابة الوصية',
  'صلاة الوتر',
]

const sahabaTitles = [
  'فضائل الصحابة',
  'معاذ بن جبل رضي الله عنه',
  'عبد الله بن سلام رضي الله عنه',
  'سالم مولى أبي حذيفة رضي الله عنه',
  'عبد الله بن عباس رضي الله عنهما',
  'عبد الله بن حذافة السهمي رضي الله عنه',
  'الطفيل بن عمرو الدوسي رضي الله عنه',
  'أبو الدرداء رضي الله عنه',
  'أبو أيوب الأنصاري رضي الله عنه',
  'أبو ذر الغفاري رضي الله عنه',
  'أُبيّ بن كعب رضي الله عنه',
  'عبادة بن الصامت رضي الله عنه',
  'حارثة بن النعمان رضي الله عنه',
  'البراء بن مالك رضي الله عنه',
  'أبو موسى الأشعري رضي الله عنه',
]

const qasasTitles = [
  'لماذا قصص القرآن؟',
  'طالوت وجالوت',
  'مؤمن آل يس',
  'عالم انتكس',
  'أصحاب السبت',
  'قارون',
  'مؤمن آل فرعون',
  'أصحاب الجنة',
  'سورة الكهف والدجال',
  'أصحاب الكهف — الجزء الأول',
  'أصحاب الكهف — الجزء الثاني',
  'أصحاب الكهف — الجزء الثالث والأخير',
  'صاحب الجنتين — صراع حضارات',
  'موسى والخضر — الجزء الأول',
  'موسى والخضر — الجزء الثاني والأخير',
  'ذو القرنين — الملك الصالح',
]

const usulTitles = [
  'لماذا ندرس العقيدة؟ وتوحيد الربوبية',
  'مناقشة الملحدين وتوحيد الألوهية',
  'أنواع العبادات ومسائل القبور والتوسل',
  'التوسل الممنوع والغلو وأنواع الشرك',
  'السحر والتنجيم وأهمية الأسماء والصفات',
  'تصحيح الإيمان بالأسماء والصفات',
  'الإيمان بالملائكة والكتب',
  'الإيمان بالرسل وحقوق النبي ﷺ',
  'الإسراء والمعجزات وأشراط الساعة الصغرى',
  'أشراط الساعة الكبرى ونعيم القبر وعذابه',
  'مشاهد يوم القيامة والإيمان بالقدر',
  'مسائل الإيمان والكفر وموانع التكفير',
  'الولاء والبراء وعقيدتنا في الصحابة',
  'عقائد الشيعة من كتبهم',
]

const bidayaTitles = [
  'مقدمة المؤلف والمياه والآنية وقضاء الحاجة',
  'السواك وخصال الفطرة والوضوء',
  'المسح على الخفين ونواقض الوضوء',
  'الغسل',
  'التيمم وإزالة النجاسة',
  'الحيض',
  'الأذان والإقامة وشروط صحة الصلاة',
  'أحكام الصلاة الوجوب والأركان والواجبات',
  'سنن الصلاة ومكروهاتها ومبطلاتها',
  'سجود السهو وصلاة الجماعة والجمعة',
  'الجنائز',
  'الزكاة',
  'الصيام والاعتكاف',
  'الحج: الشروط والمواقيت والمحظورات والأركان',
  'الحج: الواجبات والسنن والطواف والسعي والعمرة، والجهاد',
  'شروط البيع والبيوع المحرمة',
  'الخيار والربا',
  'بيع الأصول والثمار والسلم والقرض',
  'الرهن والضمان والكفالة والحوالة',
  'الصلح والحجر',
  'الوكالة والشركات',
  'المساقاة والمزارعة والإجارة والمسابقة',
  'العارية والغصب والشفعة',
  'الوديعة وإحياء الموات والجعالة',
  'اللقطة واللقيط',
  'الوقف والهبة',
  'الوصايا',
  'الفرائض',
  'العتق والنكاح أحكامه والنظر وأركانه وشروطه',
  'المحرمات والشروط والعيوب في النكاح',
  'الصداق والوليمة',
  'عشرة النساء والخلع وأحكام الطلاق',
  'سنة الطلاق وبدعته وصريحه وكنايته وعدده',
  'تعليق الطلاق والرجعة والإيلاء والظهار',
  'اللعان والعدة',
  'الرضاع والنفقات والحضانة',
  'الجنايات: أقسام القتل وشروط القصاص',
  'القصاص فيما دون النفس ومقادير الديات',
  'ديات الجروح والعاقلة وكفارة القتل',
  'الحدود: إقامتها والزنى والقذف',
  'المسكر والسرقة وقطاع الطريق والتعزير',
  'قتال البغاة والمرتد',
  'الأطعمة والصيد والذبائح',
  'الأيمان والنذر',
  'القضاء',
  'الشهادات',
  'الإقرار والختام',
]

const aghsanTitles = [
  'لماذا هذا الشرح؟ النسب الشريف والمولد عام الفيل',
  'الرضاع والنشأة ووفاة أمه وكفالة جده ثم عمه',
  'الشباب وحرب الفجار وحلف الفضول ورعي الغنم والتجارة',
  'الزواج وبناء الكعبة ووضع الحجر الأسود',
  'قبيل البعثة: التحنث والإرهاصات إلى مشارف الأربعين',
  'بدء الوحي وأوائل المسلمين',
  'الدعوة السرية ثم الجهرية وأذى قريش',
  'الهجرة إلى الحبشة وإسلام حمزة وعمر رضي الله عنهما',
  'حصار الشعب وعام الحزن والطائف',
  'الإسراء والمعراج',
  'بيعتا العقبة والهجرة إلى المدينة',
  'السنة الأولى (1): الوصول وبناء المسجد النبوي وشرع الأذان',
  'السنة الأولى (2): الصحيفة والسرايا الأولى والمؤاخاة',
  'السنة الثانية (1): تحويل القبلة وفرض الصيام وبداية الأحداث قبل بدر',
  'السنة الثانية (2): غزوة بدر الكبرى',
  'السنة الثانية (3): ما بعد بدر وبنو قينقاع والسويق',
  'ختام السنة الثانية وبداية الثالثة حتى ما قبل أحد',
  'السنة الثالثة: غزوة أحد',
  'السنة الثالثة: حمراء الأسد وما بعد أحد وزواج زينب بنت جحش رضي الله عنها',
  'ختام السنة الثالثة وبداية الرابعة: الرجيع وبئر معونة',
  'السنة الرابعة: بنو النضير وذات الرقاع',
  'بدر الآخرة وختام السنة الرابعة وبداية الخامسة: دومة الجندل',
  'السنة الخامسة: بنو المصطلق وحادثة الإفك وبراءة عائشة رضي الله عنها',
  'السنة الخامسة: غزوة الخندق (الأحزاب)',
  'بنو قريظة ووفاة سعد بن معاذ وختام السنة الخامسة',
  'الحديبية وبيعة الرضوان — السنة السادسة',
  'كتب النبي ﷺ إلى الملوك وهرقل وكسرى وختام السنة السادسة',
  'السنة السابعة: غزوة خيبر ووعد الله لأهل الحديبية',
  'السنة السابعة: فدك ووادي القرى وذات الرقاع وآية التيمم',
  'عمرة القضاء وختام السنة السابعة',
  'السنة الثامنة: غزوة مؤتة',
  'السنة الثامنة: فتح مكة',
  'بنو جذيمة وصداء وغزوة حنين وحصار الطائف',
  'الجعرانة وختام السنة الثامنة',
  'السنة التاسعة: غزوة تبوك، جيش العسرة وتوبة كعب بن مالك',
  'عام الوفود: ثقيف وحمير وموت رأس المنافقين',
  'حج أبي بكر رضي الله عنه وختام السنة التاسعة',
  'السنة العاشرة: حجة الوداع وبقية أحداثها',
  'السنة الحادية عشرة: آخر الأحداث ومرض النبي ﷺ ووفاته ﷺ',
  'غزوات الرسول ﷺ السبع والعشرون من الأبواء إلى تبوك',
  'سرايا الرسول ﷺ: 73 سرية بترتيبها',
  'أمراؤه وكُتّابه ﷺ: 16 أميراً و38 كاتباً',
  'رسله ﷺ إلى ملوك الأرض: 48 رسولاً',
  'الوفود التي وفدت عليه ﷺ — 104 وفود',
  'مؤذنو رسول الله ﷺ وأمهات المؤمنين رضي الله عنهن',
  'سراري النبي ﷺ وأولاده ﷺ',
  'أعمامه وعماته ﷺ — أحد عشر عماً وست عمات، وخاتمة الكتاب',
]

const cartoonAqidaTitles = [
  'مين بيحقق الأمنيات؟',
  'آلهة كتير بتتخانق؟',
  'إلهة الطبيعة وقلبها المسروق؟',
  'الشمعة السحرية والمواهب؟',
  'فيه سحر أبيض؟',
  'الجني الخادم في المصباح؟',
  'قدرات خارقة منذ الولادة؟',
  'مين يعلم الغيب؟',
  'أرض الموتى والذكرى تُبقي الروح؟',
  'أرواح الأسلاف تحرس العائلة؟',
  'الملوك القدامى في النجوم؟',
  'الروح جت منين؟',
  'اتبع قلبك؟',
  'الحب يفك اللعنة دائمًا؟',
  'البطل ينقذ نفسه بنفسه؟',
  'الإنسان أصله قرد؟',
  'الإنسان والحيوان: مساواة كاملة؟',
  'الطبيعة أمّنا؟',
  'الكذب الظريف والسرقة البطولية؟',
  'التمرد على الأهل باسم الحرية؟',
  'صورة البنت والولد في الكرتون؟',
  'العنف المضحك؟',
  'المشاهدة الواعية في البيت؟',
  'خريطة الكورس وخطة الأسرة',
]

const podcastEnergyTitles = [
  'الجزء الأول | الحلقة 1: مدخل وتفصيص — قانون الجذب والشاكرا والريكي.. إلحاد روحي؟',
  'الجزء الأول | الحلقة 2: الجذور — من أين جاءت الطاقة الكونية؟ وحدة الوجود والمطلق',
  'الجزء الأول | الحلقة 3: الأسلمة المضللة — حين تُلبس الوثنية ألفاظًا إسلامية',
  'الجزء الأول | الحلقة 4: قانون الجذب — هل تطلب من الكون أم من الله؟',
  'الجزء الأول | الحلقة 5: اليوجا والتأمل — رياضة أم عبادة؟',
  'الجزء الأول | الحلقة 6: الشاكرات والريكي وجلسات الطاقة — ماذا يحدث في الجلسة؟',
  'الجزء الأول | الحلقة 7: الطب الزائف باسم الطاقة — حين يُترك العلاج',
  'الجزء الأول | الحلقة 8: التنجيم والتمائم والأدوات — سوق الخرافة',
  'الجزء الأول | الحلقة 9: العقل الباطن والطفل الداخلي وتوأم الشعلة — العلاقات في قبضة الوهم',
  'الجزء الأول | الحلقة 10: الغيب البديل — تناسخ وإسقاط وكارما',
  'الجزء الأول | الحلقة 11: الآثار والضحايا — التسويق والاستدراج',
  'الجزء الأول | الحلقة 12: الخروج والبديل والوقاية — خاتمة الكورس',
  'الجزء الثاني | الحلقة 1: العارفون والنورانيون — الإلحاد الباطني بلباس الذكر',
  'الجزء الثاني | الحلقة 2: السبليمينال — الرسائل الخفية',
  'الجزء الثاني | الحلقة 3: الوقوف العائلي — علاج الأسرة بسجلات الأكاشا',
  'الجزء الثاني | الحلقة 4: السحر في شكله الجديد — ماذا يقول السحرة؟',
  'الجزء الثاني | الحلقة 5: صُنع الجورو — حركة العصر الجديد',
  'الجزء الثاني | الحلقة 6: كيف يسيطر المدرب على متابعيه؟',
  'الجزء الثاني | الحلقة 7: طاقة الأنوثة ومدربات الوعي',
  'الجزء الثاني | الحلقة 8: النباتية الروحية — حين يُحرَّم ما أحلّ الله',
  'الجزء الثاني | الحلقة 9: العين الثالثة والغدة الصنوبرية',
  'الجزء الثاني | الحلقة 10: شهادات عائدين جدد وخاتمة حماية الأسرة',
  'الجزء الثالث | الحلقة 1: الثيتا هيلينج — موجة دماغ أم عقيدة مستويات؟',
  'الجزء الثالث | الحلقة 2: الأكسس بارز — 32 نقطة أم تجميد مشاعر؟',
  'الجزء الثالث | الحلقة 3: التاروت والفنجان والكف — تسلية أم كهانة حديثة؟',
  'الجزء الثالث | الحلقة 4: أرقام الملائكة وكود 369 — رسائل سماء أم انتباه انتقائي؟',
  'الجزء الثالث | الحلقة 5: الفينج شوي وطاقة المكان — هل ترتيب البيت يجلب الرزق؟',
  'الجزء الثالث | الحلقة 6: الأحجار والكريستال — حماية وشفاء أم تجارة وهم؟',
  'الجزء الثالث | الحلقة 7: الترددات والألوان والسايماتكس — هل أنت تردد؟',
  'الجزء الثالث | الحلقة 8: البرمجة اللغوية والكوتشينج — علم أم تلاعب؟',
  'الجزء الثالث | الحلقة 9: بذور النجوم والبعد الخامس',
  'الجزء الثالث | الحلقة 10: الزوهريون وحماية الأطفال',
  'الجزء الثالث | الحلقة 11: الأياواسكا والمهلوسات باسم العلاج الروحي',
  'الجزء الثالث | الحلقة 12: الطاقة في كرتون وأنمي الأطفال — خاتمة الجزء الثالث',
]

export const SHORT_LESSONS: ShortLesson[] = [
  {
    slug: 'seera',
    title: 'السيرة النبوية',
    titleEn: 'The Prophetic Biography (Seera)',
    subtitle: 'ملخص سلسلة السيرة النبوية للشيخ علاء حامد',
    description:
      'خمس وعشرون حلقة مختصرة، نحو عشر دقائق للحلقة، تلخّص سلسلة «السيرة النبوية» للشيخ علاء حامد من البداية الإبراهيمية إلى حجة الوداع ووفاة النبي ﷺ. الملخص لا يغني عن مشاهدة السلسلة الأصلية.',
    credit:
      'الكتاب المشروح في السلسلة الأصلية: «هذا الحبيب يا محب» للشيخ أبي بكر الجزائري، مع الاستعانة بـ«الرحيق المختوم» لصفي الرحمن المباركفوري. المصادر المعتمدة: القرآن الكريم، صحيح البخاري، صحيح مسلم، سيرة ابن هشام، زاد المعاد.',
    originalUrl: 'https://youtube.com/playlist?list=PLa4RNTLB5f-tnV8iZmeAmsWhRjv0lCpLb',
    materialUrl:
      'https://www.mediafire.com/file/wug46oehfpw3o6x/seera-summary-scientific-material-ar.pdf/file',
    materialLabel: 'تحميل المادة العلمية (109 صفحة PDF)',
    episodes: seeraTitles.map((title, i) => ({
      n: i + 1,
      title,
      youtubeId: [
        'LDYwqtyL1BA',
        'OEZQdqeWmvw',
        'K1oXdHskiYE',
        'yMnehwJzOmc',
        '21gnWMESNtk',
        'pi1GC6yQ-ZA',
        'Q6iuGh0y-t0',
        'z3u09tsJ0aI',
        'LkeZ9qFGBgg',
        'uU-hA7GK5sc',
        'fLqOM5OYSls',
        '1eZuo_qEWOg',
        'NFYziRZJoWY',
        '5PCZJNM0TZg',
        'o_IYrdYUWvU',
        'xxpfDuJOZnc',
        '-YUwM0EahQE',
        'rj2suwN6Jvk',
        'ZBQ-vNWw758',
        'N6zU4FIvLHU',
        '_NRFpBUFqx4',
        'YDYCJ_gCcg4',
        'lWfQzElgE14',
        '_3NuOaNlt2I',
        '46hUo4UnMHU',
      ][i] ?? '',
    })),
  },
  {
    slug: 'sunan-mahjoura',
    title: 'سنن مهجورة',
    titleEn: 'Neglected Sunnahs',
    subtitle: 'ملخص برنامج سنن مهجورة للدكتور عمرو نور الدين',
    description:
      'ست وعشرون حلقة مختصرة، كل حلقة سنة واحدة من السنن المهجورة، تلخّص برنامج «سنن مهجورة» للدكتور عمرو نور الدين بأمانة واختصار. الملخص لا يغني عن مشاهدة الحلقات الأصلية كاملة.',
    credit:
      'البرنامج الأصلي: «سنن مهجورة» للدكتور عمرو نور الدين على قناة المحبة الفضائية. المصادر والمراجع كما وردت في الحلقات الأصلية، ومتى ورد قرآن في الحلقات فتلاوته بصوت الشيخ محمد صديق المنشاوي رحمه الله. إعداد: الأخصائي النفسي محمد أبو زيد.',
    originalUrl: 'https://youtube.com/playlist?list=PLHF954secJv7XXuJW-tVtWes1L2aDlCGu',
    materialUrl:
      'https://www.mediafire.com/file/6qyoms4e1x9d2ca/sunan-mahjoura-scientific-material-ar.pdf/file',
    materialLabel: 'تحميل المادة العلمية (93 صفحة PDF)',
    episodes: sunanTitles.map((title, i) => ({
      n: i + 1,
      title,
      youtubeId: [
        'agvsW_sQ9-8',
        'MgOO7uo1nqc',
        'YmlO8566B-8',
        '6XaA-LF7jVI',
        'dzDhPhAIS8A',
        'QS8J710x9vA',
        'WpIeqn2dBw8',
        '1J-G11d-dww',
        '-KGlhwHLQnY',
        'Vx_5odoC0Pw',
        'zlE3mosB-Ho',
        'UNwra-6x-kY',
        '0VGXpGCc83c',
        'dIPNEOuQFk0',
        'n55S72LDMpQ',
        'kx6Ncv3Ek8Q',
        '9Ls2k56cMlk',
        'I3wsZaWTenY',
        'pRJCQldo78Q',
        'B2sB_x2cCCY',
        'tkyhT0oPCkQ',
        'I395lj3KLKY',
        'QMd6VSsoyFo',
        'l8ZPAMRhaO0',
        'BnjiS6jT_ro',
        'frc9SHHgvnI',
      ][i] ?? '',
    })),
  },
  {
    slug: 'sahaba',
    title: 'قصص الصحابة مختصرة',
    titleEn: 'Stories of the Companions (Summarized)',
    subtitle: 'ملخص سلسلة قصص الصحابة للشيخ علاء حامد',
    description:
      'خمس عشرة حلقة مختصرة، نحو عشر دقائق للحلقة، تلخّص سلسلة «قصص الصحابة» للشيخ علاء حامد بأمانة واختصار، من فضائل الصحابة إلى سير أعلامهم رضي الله عنهم. الملخص لا يغني عن مشاهدة الحلقات الأصلية كاملة.',
    credit:
      'السلسلة الأصلية: «قصص الصحابة» للشيخ علاء حامد. المصادر والمراجع كما وردت في الحلقات الأصلية، ومتى ورد قرآن في الحلقات فتلاوته بصوت الشيخ محمد صديق المنشاوي رحمه الله. إعداد: الأخصائي النفسي محمد أبو زيد.',
    originalUrl: 'https://youtube.com/playlist?list=PL1i_D1Vw3d5ON4r03awUn6gPbgpCgb9xl',
    materialUrl:
      'https://www.mediafire.com/file/ut8eb5arjsgzym0/sahaba-scientific-material-ar.pdf/file',
    materialLabel: 'تحميل المادة العلمية (74 صفحة PDF)',
    episodes: sahabaTitles.map((title, i) => ({
      n: i + 1,
      title,
      youtubeId: [
        '64nxEP-jcDE',
        '2Y3ENRpwXwc',
        'N1WOtCKXZnA',
        'sgrWOMS1FMA',
        'FBIxQKN36YA',
        'K9sepP-bwIE',
        'y90T_FzfMao',
        'szaMlJS1WNI',
        'zTABuKIc2yA',
        'fE2taFIl0jw',
        'mavXQumBMx0',
        'fGSlZgVUOCs',
        'DwqWnZ-ttwo',
        'qZPiDxB7yqk',
        'M1fwTKD9jEo',
      ][i] ?? '',
    })),
  },
  {
    slug: 'qasas-quran',
    title: 'قصص القرآن مختصرة',
    titleEn: 'Stories of the Quran (Summarized)',
    subtitle: 'ملخص سلسلة قصص القرآن للشيخ علاء حامد على قناة المجد العلمية',
    description:
      'ست عشرة حلقة مختصرة، نحو عشر دقائق للحلقة، تلخّص سلسلة «قصص القرآن» للشيخ علاء حامد على قناة المجد العلمية بأمانة واختصار، من طالوت وجالوت إلى ذي القرنين. الملخص لا يغني عن مشاهدة الحلقات الأصلية كاملة.',
    credit:
      'السلسلة الأصلية: «قصص القرآن» للشيخ علاء حامد على قناة المجد العلمية. المصادر والمراجع كما وردت في الحلقات الأصلية، ومتى ورد قرآن في الحلقات فتلاوته بصوت الشيخ محمد صديق المنشاوي رحمه الله. إعداد: الأخصائي النفسي محمد أبو زيد.',
    originalUrl: 'https://youtube.com/playlist?list=PL1i_D1Vw3d5O3r_DZ9LtWUWk2SQKQ0rYi',
    materialUrl:
      'https://www.mediafire.com/file/6d40zst9608v04q/qasas-quran-scientific-material-ar%25282%2529.pdf/file',
    materialLabel: 'تحميل المادة العلمية (138 صفحة PDF)',
    episodes: qasasTitles.map((title, i) => ({
      n: i + 1,
      title,
      youtubeId: [
        'AUYGhVuCnSo',
        'srwldnPb7RM',
        'JW_P1sio7Ns',
        'o7SKL_UCwVE',
        '32ygQMUz18g',
        'dLgbgQg2hz4',
        't664E5nkQ8w',
        'mKUa_GWzGwo',
        'Sw-jZCskU1I',
        'jF0arbXd8d0',
        'OCIChsAVh6M',
        'Zp9E3Vvhhxo',
        '7T35nUXeIIk',
        'sh1ZKtHWy4s',
        'qQCf2cFCjAI',
        'Wr0qcIvN2XA',
      ][i] ?? '',
    })),
  },
  {
    slug: 'usul-iman',
    title: 'شرح أصول الإيمان مختصرة',
    titleEn: 'Explanation of the Foundations of Faith (Summarized)',
    subtitle: 'ملخص شرح كتاب أصول الإيمان للشيخ علاء حامد',
    description:
      'أربع عشرة حلقة مختصرة تلخّص شرح الشيخ علاء حامد لكتاب «أصول الإيمان في ضوء الكتاب والسنة» بأمانة واختصار، من توحيد الربوبية والألوهية إلى الإيمان بالملائكة والكتب والرسل واليوم الآخر والقدر. الملخص لا يغني عن مشاهدة الشرح الأصلي كاملًا.',
    credit:
      'الكتاب المشروح: «أصول الإيمان في ضوء الكتاب والسنة»، إعداد نخبة من العلماء، تقديم الشيخ صالح بن عبد العزيز آل الشيخ، إصدار مجمع الملك فهد لطباعة المصحف الشريف. الشرح الأصلي للشيخ علاء حامد. المصادر والمراجع كما وردت في الدروس الأصلية، ومتى ورد قرآن في الحلقات فتلاوته بصوت الشيخ محمد صديق المنشاوي رحمه الله. إعداد: الأخصائي النفسي محمد أبو زيد.',
    originalUrl: 'https://youtube.com/playlist?list=PL1i_D1Vw3d5OOCuGDrC-t3cBIrSmYRAsg',
    summaryUrl: 'https://youtube.com/playlist?list=PLbEktqqan8Ss',
    materialUrl:
      'https://www.mediafire.com/file/a0y3e1pnc0a0jqq/usul-iman-scientific-material-ar%25282%2529.pdf/file',
    materialLabel: 'تحميل المادة العلمية (130 صفحة PDF)',
    episodes: usulTitles.map((title, i) => ({
      n: i + 1,
      title,
      youtubeId: [
        'XG41m5Rs5so',
        'UwB3jGxofXI',
        'AzH4i0QQicw',
        '6-xofnxFr0A',
        'BO7b510KYQ4',
        'RakL-HpIjmA',
        'djaO22VceI8',
        '9MlBG1Q28vI',
        'fDk3mzFzzgw',
        'p9wCFeujE1E',
        'zkAVaza8zHk',
        'TzaQ9sh_ESw',
        'oa5QapJblwI',
        'B-fXTC6wDqw',
      ][i] ?? '',
    })),
  },
  {
    slug: 'bidaya-motafaqqeh',
    title: 'بداية المتفقه مختصرة',
    titleEn: 'Beginning of the Fiqh Student (Summarized)',
    subtitle: 'ملخص شرح الشيخ وحيد بن عبد السلام بالي لكتابه بداية المتفقه',
    description:
      'سبع وأربعون حلقة مختصرة تلخّص شرح الشيخ وحيد بن عبد السلام بالي لكتابه «بداية المتفقه» في دورته المكثفة بأمانة واختصار، في ستة وثلاثين كتابًا من الطهارة والصلاة والزكاة والصيام والحج إلى المعاملات والنكاح والجنايات والحدود والقضاء والشهادات والإقرار. الملخص لا يغني عن مشاهدة الشرح الأصلي كاملًا.',
    credit:
      'الكتاب المشروح: «بداية المتفقه» للشيخ وحيد بن عبد السلام بالي، مختصر فقه على أبواب منار السبيل على الراجح بدليله. الشرح الأصلي بصوت المؤلف نفسه في الدورة المكثفة. تنبيه: كتاب الفرائض (الحلقة 28) من شرح الشيخ نور شعلان، لأن الشيخ وحيد لم يشرحه في الدورة المكثفة، كما صُرّح في الحلقة نفسها. ومتى ورد قرآن في الحلقات فتلاوته بصوت الشيخ محمد صديق المنشاوي رحمه الله. إعداد: الأخصائي النفسي محمد أبو زيد.',
    originalUrl: 'https://archive.org/details/bedayet.motafaqqeh',
    summaryUrl: 'https://youtube.com/playlist?list=PLE3HZhR-ik9M',
    materialUrl: 'https://www.mediafire.com/file/tlrnbqhxs2aq7xr/bidaya-motafaqqeh-scientific-material-ar.pdf/file',
    materialLabel: 'تحميل المادة العلمية (335 صفحة PDF)',
    episodes: bidayaTitles.map((title, i) => ({
      n: i + 1,
      title,
      youtubeId: [
        '0K7d87UhM74',
        '0_b4gmT1Lv0',
        'D-24zz7phzE',
        '17E-_griUtY',
        'tEhtt8eVvXA',
        'JsK-XujB1Ic',
        'NWO19I8ukPc',
        'g08eONlAuB4',
        'NmLSVD9FnPM',
        'FUw5jM9WVbc',
        'FK6wqqg6358',
        'VwTgasCeHNs',
        'SxAvdpk3Eao',
        'mbG6siNV-VY',
        '2Wh8ula8TMQ',
        'DPAFHoBw6Uc',
        '5kOQehxSPBs',
        'SgxeB2np8g4',
        'wTa3tAjizhw',
        'wjCwBXn8STw',
        '-lXDDAo63Ds',
        'rRrP2SooNbc',
        'Pm7ZzzH241k',
        'jLRvpoOxmfc',
        'ccf6592-2yw',
        'Gu6cJ5Au6QY',
        'mKnJ8Qp5Nqw',
        'FKdOk9reiTQ',
        '9hDxa7IFn_k',
        'jVa5-RzQzzo',
        'QlzLffipQCA',
        'm4xPQ755EXo',
        'uYaJvmCOX4A',
        'S-G4TAoIIWo',
        '732qHQ2hjTU',
        'u6XhE6InTE8',
        'PtAqdbIhWz4',
        'TzIKvwfMEI4',
        'inky9v-MzH4',
        'lkvlfI96mgY',
        'KuVMPSRrdFs',
        'zB7zYHkNaAc',
        '2ch3nlB2VSw',
        '3aDplSmujcw',
        'Qa5knqTycKg',
        'Twg0iDikVww',
        'spPxwGZEL9A',
      ][i] ?? '',
    })),
  },
  {
    slug: 'aghsan-nadiya',
    title: 'السيرة النبوية | الأغصان الندية شرح الخلاصة البهية',
    titleEn: 'The Prophetic Biography | Al-Aghsan al-Nadiya',
    subtitle: 'سلسلة السيرة النبوية بترتيب أحداثها من كتاب الأغصان الندية شرح الخلاصة البهية',
    description:
      'سبع وأربعون حلقة روائية هادئة تروي السيرة النبوية بترتيب أحداثها من كتاب «الأغصان الندية شرح الخلاصة البهية بترتيب أحداث السيرة النبوية»، من النسب الشريف والمولد عام الفيل إلى البعثة والهجرة وسنوات المدينة الإحدى عشرة، ثم الأبواب الختامية: الغزوات والسرايا والأمراء والكُتّاب والرسل والوفود والمؤذنين وأمهات المؤمنين والسراري والأولاد والأعمام والعمات.',
    credit:
      'المصدر الوحيد: كتاب «الأغصان الندية شرح الخلاصة البهية بترتيب أحداث السيرة النبوية» لأبي أسماء محمد بن طه بن شعبان، تقديم الشيخ وحيد بن عبد السلام بالي والدكتور عبد الباري محمد الطاهر، دار ابن حزم – دار سبل السلام، الطبعة الثانية 1433هـ/2012م. المتن المشروح «الخلاصة البهية» للشيخ وحيد بن عبد السلام بالي. ومتى ورد قرآن في الحلقات فتلاوته بصوت الشيخ محمد صديق المنشاوي رحمه الله والآية معروضة على الشاشة. إعداد: الأخصائي النفسي محمد أبو زيد.',
    originalUrl: 'https://shamela.ws/book/122394',
    summaryUrl: 'https://youtube.com/playlist?list=PLXsj1iOwlQYc',
    materialUrl: 'https://www.mediafire.com/file/10dy36rulhxru9k/al-aghsan-al-nadiya.pdf/file',
    materialLabel: 'تحميل كتاب الأغصان الندية نفسه (666 صفحة PDF)',
    episodes: aghsanTitles.map((title, i) => ({
      n: i + 1,
      title,
      youtubeId: [
        '9hiAGiI30Sk',
        'HM-WSNA9UHY',
        'RqRvfCV0OJo',
        'HXrhixQR224',
        'GKnWNYK0sNc',
        'aoZbxqY7azU',
        'V9DS-i7Ktsk',
        'lP_7eh_8cw0',
        'kYLsc0DIdX4',
        'V2eQNFZJxsg',
        '4quwgXX4zfQ',
        'fAhh2KxErLM',
        'xcDoh_2oW3s',
        '7QC8tyzkj2Y',
        '_EAr0ZGz7tY',
        'aLRahYT-qnk',
        'QAHuHZCz6lo',
        'ZuQvJT_zzUY',
        'FBTWQms9svw',
        'kCIUWhwK0YU',
        'Gb2h1bDP8Ds',
        'og74rQbEfK4',
        'qwzQnQo6J-s',
        'gTTPeUhrWAE',
        'SgeKMN6477k',
        'lwyQiO542_E',
        '2mtRe9Y2nqg',
        'qACOxLYeQGg',
        'usc9tl5NCjQ',
        '-oWnO0IPJ80',
        'lL0dIMZgY14',
        'JgLEbp1v3vs',
        'D9WYa77_hGw',
        'Dk3L-geaI88',
        'Q2-5_EEBNHY',
        'LAw0mq3ZjRE',
        'bElXcIIqGf4',
        'JO0Q4NRteVA',
        'P6tCOvhl24o',
        'R5MamXnqyH0',
        'e48ObDpncqw',
        'IPMcM6SmLoo',
        'ilbXl0YGQoU',
        'axBh3gUVTEI',
        'moqypUFBiVs',
        'LOPwfycFWDk',
        'B-AssBcDbAA',
      ][i] ?? '',
    })),
  },
  {
    slug: 'cartoon-aqida-adults',
    title: 'ماذا يعلّم الكرتون أبناءنا؟',
    titleEn: 'What Does Cartoon Teach Our Children? (For Adults)',
    subtitle: 'نسخة الكبار: قراءة عقدية وتربوية في رسائل الكرتون الخفية لأبنائنا',
    description:
      'سلسلة للكبار تفكّك بهدوء المشاهد المألوفة في كرتون الأطفال: من أي معتقد أو أسطورة جاءت الفكرة، وماذا تعني داخل القصة، وأين تخالف عقيدتنا، وما التصحيح بالدليل من القرآن والسنة الصحيحة، وماذا نقول للطفل عمليًا بعد المشاهدة. أربع وعشرون حلقة كاملة، مع مادة علمية وشهادة عند إتمام الحلقات كلها.',
    credit:
      'إعداد وتقديم: الأخصائي النفسي محمد أبو زيد. المقاطع القصيرة المعروضة داخل إطار للشرح والنقد التعليمي فقط، وحقوقها لأصحابها. ومتى ورد قرآن في الحلقات فتلاوته بصوت الشيخ محمد صديق المنشاوي رحمه الله.',
    summaryUrl: 'https://youtube.com/playlist?list=PLQMFj4KNgSe0',
    materialUrl: '/materials/cartoon-aqida-adults.html',
    materialLabel: 'المادة العلمية الكاملة (24 حلقة)',
    episodes: cartoonAqidaTitles.map((title, i) => ({
      n: i + 1,
      title,
      youtubeId: [
        'P0AHkA-rLYM',
        'A8G3JLOERRc',
        '-U-oCaAtTxE',
        'M8w3gvWGuBs',
        'KZtIkafAB10',
        '6cqa3lq4eRg',
        'mItvChQTOQs',
        'oClR6LgNf98',
        'um082ELgx-I',
        'a71R0RM6qcI',
        '1_PU4Xf8rM0',
        '-lMiFqs9fIc',
        '0nk-DRqDBlo',
        '8oZLn3O5EDY',
        'Z9F30S_jCLI',
        'Hsqb_VNr474',
        'ZzkyCVcpBK4',
        '90Rq0JT-FBI',
        '3LhvoS61aBc',
        'afc9sDfjcVk',
        'ry6_y91t1jY',
        'z-4U6CXVk9I',
        '7Vp9EfGZwoY',
        '0ZLaYCDr1rI',
      ][i] ?? '',
    })),
  },
  {
    slug: 'podcast-energy',
    title: 'بودكاست علوم الطاقة',
    titleEn: 'Energy Sciences Podcast',
    subtitle: 'تفكيك علوم الطاقة بالدليل العلمي والرد الشرعي — الأجزاء الثلاثة كاملة',
    description:
      'أربع وثلاثون حلقة كاملة في ثلاثة أجزاء (12 + 10 + 12)، نحو عشرين دقيقة للحلقة، تفكّك ادعاءات «علوم الطاقة» بابًا بابًا: قانون الجذب والشاكرات والريكي واليوجا والتنجيم وتوأم الشعلة والكارما وغيرها، بسؤالين ثابتين في كل ادعاء: ما الدليل العلمي؟ وما الحكم الشرعي؟ مع البديل الشرعي والنفسي العملي، وشهادة إتمام عند إنهاء الحلقات كلها. المادة العلمية (كتاب البودكاست) تُضاف هنا فور صدورها بإذن الله.',
    credit:
      'إعداد وتقديم: الأخصائي النفسي محمد أبو زيد. مصادر الحلقات كما نُطقت وكُتبت في نهاية كل حلقة، وهي ثلاثة فقط: د. هيثم طلعت (كتاب «الإلحاد الروحي وخطره على العقيدة والعقل» وحلقاته)، ود. سندس عبدالحليم (فيديوهاتها في كشف مدربي الطاقة)، و«قرار إزالة» للأستاذين معاذ عليان ومحمود داود (لقاءات كشف حقيقة العلاج بالطاقة). جزاهم الله خيرًا.',
    // TODO(material): when the podcast book is published, set materialUrl to its
    // download link (e.g. MediaFire PDF) and materialLabel, e.g.
    // 'تحميل كتاب بودكاست علوم الطاقة (PDF)'. No placeholder link until then.
    // Playlists: part 1 PLKI-FzY3wSB4, part 2 PLHJEniBLKag0, part 3 PLOQLg9L8VSCE
    // (episodes are embedded below in order; no single summaryUrl covers all three).
    episodes: podcastEnergyTitles.map((title, i) => ({
      n: i + 1,
      title,
      youtubeId: [
        '_MFlt6lHwnw',
        'j6Q5zqWbd4Y',
        'Y45NrsgE33s',
        'jq9EoGKYjzw',
        '3nqGEpgU9ek',
        '9nXy0ayiB7o',
        'rNfqYXf6TSU',
        'uTiAaarU0tU',
        'qHvhvTQUi40',
        'MCaW3GjfSAs',
        'uPDdb8GrBt8',
        'Fk3-WRywR7A',
        'HlYkYg8IVQ4',
        'h9jHW8gJglY',
        'lvzNs0aVoso',
        'hCgt0YudHj4',
        'cChHRF9fLlI',
        'AXBzpPZWJ5c',
        'O1zwkSKnDQ0',
        'XqzVLHYpOKE',
        'Okkd5EmR4lE',
        'yKae-LIits0',
        'SYtUe7lmD9s',
        'Kbw7jfsSoNE',
        'iLN7K1R3e5c',
        '-KyJ4yNj1BM',
        'GbHlP6uGyq8',
        'LKbPhLdQS8M',
        'oEsQ8519QbM',
        'VJ7Ip1JrEI0',
        'C3kegkpBd9I',
        'YBRsGcIKfCQ',
        '2F3oGbrT0iQ',
        'kKOvQqpDlNo',
      ][i] ?? '',
    })),
  },
]

export const getShortLesson = (slug: string) => SHORT_LESSONS.find((l) => l.slug === slug)

// ---------- progress + certificate (device-local) ----------
const progressKey = (slug: string) => `samee3_short_lessons_progress_v1:${slug}`
const certKey = (slug: string) => `samee3_short_lessons_cert_v1:${slug}`

export function loadWatched(slug: string): number[] {
  try {
    const raw = localStorage.getItem(progressKey(slug))
    const arr = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'number') : []
  } catch {
    return []
  }
}

export function saveWatched(slug: string, watched: number[]) {
  try {
    localStorage.setItem(progressKey(slug), JSON.stringify(watched))
  } catch {}
}

export interface LessonCertificate {
  name: string
  code: string
  date: string // ISO date
}

export function loadCertificate(slug: string): LessonCertificate | null {
  try {
    const raw = localStorage.getItem(certKey(slug))
    if (!raw) return null
    const c = JSON.parse(raw)
    return c && c.name && c.code ? c : null
  } catch {
    return null
  }
}

export function saveCertificate(slug: string, cert: LessonCertificate) {
  try {
    localStorage.setItem(certKey(slug), JSON.stringify(cert))
  } catch {}
}

// Certificate code: SM-<base64url payload>.<checksum>. The payload carries
// slug|name|date so the verify page can decode and re-check it without a server.
const b64url = (s: string) =>
  btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const unb64url = (s: string) =>
  decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))))

function checksum(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0
  return h.toString(36).toUpperCase().padStart(6, '0').slice(-6)
}

export function makeCertificateCode(slug: string, name: string, date: string): string {
  const payload = b64url(`${slug}|${name}|${date}`)
  return `SM-${payload}.${checksum(payload + 'samee3')}`
}

export function parseCertificateCode(
  code: string,
): { slug: string; name: string; date: string } | null {
  try {
    const m = code.trim().match(/^SM-([A-Za-z0-9_-]+)\.([A-Z0-9]{6})$/)
    if (!m || checksum(m[1] + 'samee3') !== m[2]) return null
    const [slug, name, date] = unb64url(m[1]).split('|')
    if (!slug || !name || !date || !getShortLesson(slug)) return null
    return { slug, name, date }
  } catch {
    return null
  }
}
