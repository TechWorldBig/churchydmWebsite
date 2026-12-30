import { useEffect, useMemo, useState } from 'react'
import { Download, Languages, RefreshCw } from 'lucide-react'
import { getAttendance, getGallery, getMembers, getProgramPoints, getWeeklyPrograms, getYearArchives } from '../data/api'
import { downloadHtmlPdf } from '../data/pdf'
import annualDocumentsArtwork from '../assets/admin-annual-documents.jpg'
import type { AttendanceRecord, GalleryPhoto, Member, ProgramPoint, WeeklyProgram } from '../data/memberStore'
import ydmLogo from '../assets/jsc-ydm-logo-certificate.png'
import churchEmblem from '../assets/jsc-kollemcode-emblem-transparent.png'

type Language = 'en' | 'ta'
type SpeechKind = 'welcome' | 'thanks'
type AnnualData = { members: Member[]; attendance: AttendanceRecord[]; points: ProgramPoint[]; gallery: GalleryPhoto[]; weekly: WeeklyProgram[] }
const emptyData: AnnualData = { members: [], attendance: [], points: [], gallery: [], weekly: [] }
const currentYear = String(new Date().getFullYear())
const escapeHtml = (value: string) => value.replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character] || character)
const unique = (items: string[]) => [...new Set(items.map(item => item.trim()).filter(Boolean))]
const joinNames = (items: string[], fallback: string) => items.length ? items.join(', ') : fallback

function yearlySnapshot(data: AnnualData, year: string) {
  const prefix = `${year}-`
  const attendance = data.attendance.filter(row => row.date.startsWith(prefix))
  const points = data.points.filter(row => row.date.startsWith(prefix))
  const gallery = data.gallery.filter(row => row.date.startsWith(prefix))
  const weekly = data.weekly.filter(row => row.date.startsWith(prefix))
  const leaders = data.members.filter(member => { const role = member.role.toLowerCase(); return role && !role.includes('member') && !role.includes('child') && !role.includes('elder') })
  return {
    hasData: attendance.length + points.length + gallery.length + weekly.length > 0,
    memberCount: data.members.length,
    leaders,
    meetingCount: new Set(attendance.map(row => row.date)).size,
    presentCount: attendance.filter(row => row.present).length,
    absentCount: attendance.filter(row => !row.present).length,
    participantCount: new Set([...attendance.map(row => row.memberId), ...points.map(row => row.memberId), ...weekly.map(row => row.memberId)]).size,
    answerCount: points.reduce((sum, row) => sum + row.questionsAnswered, 0),
    programs: unique(points.map(row => row.program)),
    weeklyPrograms: unique(weekly.map(row => row.programName)),
    eventHighlights: unique(gallery.map(row => row.description)),
  }
}
function createSpeech(kind: SpeechKind, language: Language, year: string, snapshot: ReturnType<typeof yearlySnapshot>) {
  const leaderNames = joinNames(snapshot.leaders.map(member => `${member.name} (${member.role})`), language === 'en' ? 'our ministry leaders' : 'எங்கள் ஊழியத் தலைவர்கள்')
  const programs = joinNames(snapshot.programs, language === 'en' ? 'Bible-centred learning activities' : 'வேதாகம மையமான கற்றல் நிகழ்ச்சிகள்')
  const weekly = joinNames(snapshot.weeklyPrograms, language === 'en' ? 'weekly worship and fellowship programs' : 'வாராந்திர ஆராதனை மற்றும் ஐக்கிய நிகழ்ச்சிகள்')
  const events = joinNames(snapshot.eventHighlights, language === 'en' ? 'our fellowship and ministry events' : 'எங்கள் ஐக்கிய மற்றும் ஊழிய நிகழ்வுகள்')
  if (language === 'ta') {
    const opening = kind === 'welcome' ? 'இந்த ஆசீர்வாதமான ஆண்டு விழாவிற்கு உங்கள் அனைவரையும் அன்புடன் வரவேற்கிறேன்.' : 'இந்த ஆண்டு விழாவை ஆசீர்வாதமாக நிறைவு செய்ய உதவிய அனைவருக்கும் மனமார்ந்த நன்றியைத் தெரிவித்துக்கொள்கிறேன்.'
    const closing = kind === 'welcome' ? 'உங்கள் அனைவரையும் மீண்டும் அன்புடன் வரவேற்கிறேன். பரிசுத்த ஆவியானவர் இந்த ஆண்டு விழாவின் ஒவ்வொரு நிகழ்வையும் நடத்தி, இயேசு கிறிஸ்துவின் நாமத்தை மகிமைப்படுத்துவாராக. ஆமென்.' : 'ஒவ்வொருவரின் ஜெபம், நேரம், திறமை மற்றும் அன்பான பங்களிப்பிற்காக மீண்டும் நன்றி கூறுகிறோம். எல்லா மகிமையும் இயேசு கிறிஸ்துவுக்கே உரியது. தேவன் உங்கள் அனைவரையும் ஆசீர்வதிப்பாராக. ஆமென்.'
    return `கர்த்தருக்கு ஸ்தோத்திரம்! ${opening}

முதலாவதாக, நம்மை இரட்சித்து, இந்த ${year} ஆம் ஆண்டில் காத்து, வழிநடத்தி, இந்த ஆண்டு விழாவில் ஒன்றுகூடச் செய்த நம்முடைய ஆண்டவரும் இரட்சகருமான இயேசு கிறிஸ்துவுக்கு நன்றியும் மகிமையும் செலுத்துகிறோம். “எல்லாவற்றிற்கும் ஸ்தோத்திரஞ்செய்யுங்கள்; அப்படிச் செய்வதே கிறிஸ்து இயேசுவுக்குள் உங்களைக்குறித்துத் தேவனுடைய சித்தமாயிருக்கிறது” — 1 தெசலோனிக்கேயர் 5:18.

இரண்டாவதாக, எங்கள் அன்பிற்குரிய சபை போதகர் பாஸ்டர் Finny அவர்களையும், அவருடைய குடும்பத்தினரையும் மரியாதையுடனும் அன்புடனும் வரவேற்று நன்றி கூறுகிறோம். அவர்களுடைய ஜெபம், ஆவிக்குரிய ஆலோசனை, ஊக்கம் மற்றும் தியாகமான ஆதரவு YDM இளைஞர்களை கிறிஸ்துவில் வளர உதவுகிறது.

மூன்றாவதாக, சபைக் கமிட்டி உறுப்பினர்கள் அனைவருக்கும் எங்கள் மனமார்ந்த வரவேற்பையும் நன்றியையும் தெரிவித்துக்கொள்கிறோம். சபையின் ஒழுங்கு, திட்டமிடல், ஆதரவு மற்றும் ஊழிய வாய்ப்புகளுக்காக அவர்கள் வழங்கும் ஒத்துழைப்பை நன்றியுடன் நினைவுகூருகிறோம்.

நான்காவதாக, YDM தலைவர்கள் மற்றும் ஒருங்கிணைப்பாளர்களான ${leaderNames} ஆகியோரை அன்புடன் கௌரவிக்கிறோம். ஜெபத்துடன் திட்டமிட்டு, இளைஞர்களை வழிநடத்தி, நிகழ்ச்சிகளை ஒருங்கிணைத்து, ஒவ்வொரு உறுப்பினரையும் ஊக்குவித்த அவர்களுடைய உண்மையுள்ள சேவைக்கு நன்றி.

ஐந்தாவதாக, எங்கள் YDM குடும்பத்தின் ${snapshot.memberCount} உறுப்பினர்கள் அனைவரையும் அன்புடன் வரவேற்று நன்றி கூறுகிறோம். உங்கள் விசுவாசமான பங்கேற்பு, ஜெபம், பாடல், சாட்சி, வேதவசனப் பயிற்சி மற்றும் சேவை இந்த ஊழியத்தின் உயிரோட்டமாக உள்ளது.

ஆறாவதாக, இன்று நடைபெறும் இந்த ஆண்டு விழாவில் நேரில் கலந்துகொண்டுள்ள மதிப்பிற்குரிய விருந்தினர்கள், பெற்றோர்கள், சபை விசுவாசிகள், நண்பர்கள் மற்றும் அனைவரையும் அன்புடன் வரவேற்று மனமார்ந்த நன்றி கூறுகிறோம். உங்கள் வருகை இந்த விழாவிற்கு மகிழ்ச்சியையும் ஊக்கத்தையும் அளிக்கிறது.

இந்த ஆண்டின் பதிவுகளின்படி ${snapshot.participantCount} பேர் ஊழியச் செயல்பாடுகளில் பங்கேற்றுள்ளனர்; ${snapshot.meetingCount} கூடுகை நாட்களில் ${snapshot.presentCount} வருகைகள் பதிவு செய்யப்பட்டுள்ளன. ${programs} நிகழ்ச்சிகளில் ${snapshot.answerCount} பதில்கள் அளிக்கப்பட்டன. ${weekly} மற்றும் ${events} போன்ற நிகழ்வுகள் நமது ஜெபம், வேதாகமக் கற்றல், சேவை மற்றும் ஐக்கியத்தை வளப்படுத்தின.

${closing}`
  }
  const opening = kind === 'welcome' ? 'It is my joy to warmly welcome every one of you to this blessed Annual Day celebration.' : 'It is my privilege to offer our heartfelt vote of thanks to everyone who helped make this Annual Day celebration meaningful and blessed.'
  const closing = kind === 'welcome' ? 'Once again, we warmly welcome you all. May the Holy Spirit lead every part of this Annual Day and may the name of Jesus Christ alone be glorified. Amen.' : 'We once again thank everyone for your prayers, time, talents and loving contribution. All glory belongs to Jesus Christ alone. May God richly bless you all. Amen.'
  return `Praise the Lord! ${opening}

First, we thank and glorify our Lord and Saviour Jesus Christ, who redeemed us, protected us, guided us throughout ${year}, and graciously brought us together for this Annual Day. “In every thing give thanks: for this is the will of God in Christ Jesus concerning you.” — 1 Thessalonians 5:18.

Second, we respectfully welcome and thank our beloved Church Pastor, Pastor Finny, and his family. Their prayers, spiritual counsel, encouragement and sacrificial support help the young people of YDM grow in Christ and remain faithful to the church.

Third, we warmly welcome and thank every member of the Church Committee. We gratefully recognise their cooperation in church administration, planning, practical support and the ministry opportunities they provide for our young people.

Fourth, we honour and thank our YDM leaders and coordinators, including ${leaderNames}. Their prayerful planning, guidance, coordination and faithful encouragement have helped every member participate, develop their gifts and serve with unity.

Fifth, we lovingly welcome and thank all ${snapshot.memberCount} members of our YDM family. Your faithful participation, prayers, songs, testimonies, Bible learning and service give life and strength to this ministry.

Sixth, we warmly welcome and sincerely thank everyone present here today for this Annual Day function—our honoured guests, parents, church believers, friends and well-wishers. Your presence adds joy, encouragement and fellowship to this celebration.

Our records show ${snapshot.participantCount} participants across the year, with ${snapshot.presentCount} present attendances over ${snapshot.meetingCount} meeting days. Our young people completed ${snapshot.answerCount} answers through ${programs}. Weekly ministry such as ${weekly}, together with memorable events including ${events}, strengthened our prayer, biblical learning, service and fellowship.

${closing}`
}

function createModernSpeech(kind: SpeechKind, language: Language, year: string, snapshot: ReturnType<typeof yearlySnapshot>) {
  const leaders = joinNames(snapshot.leaders.map(member => `${member.name} (${member.role})`), language === 'en' ? 'our YDM leaders and coordinators' : 'எங்கள் YDM தலைவர்கள் மற்றும் ஒருங்கிணைப்பாளர்கள்')
  const programs = joinNames(snapshot.programs, language === 'en' ? 'Bible Quiz, Bible Reference and Song Survey' : 'வேதாகம வினாடி வினா, வேதாகம குறிப்பு மற்றும் பாடல் ஆய்வு')
  const weekly = joinNames(snapshot.weeklyPrograms, language === 'en' ? 'our weekly worship and fellowship gatherings' : 'வாராந்திர ஆராதனை மற்றும் ஐக்கியக் கூடுகைகள்')
  const events = joinNames(snapshot.eventHighlights, language === 'en' ? 'our fellowship and ministry events' : 'எங்கள் ஐக்கிய மற்றும் ஊழிய நிகழ்வுகள்')
  const leaderCount = snapshot.leaders.length

  if (language === 'ta') {
    if (kind === 'welcome') return `கர்த்தருடைய பரிசுத்த நாமத்திற்கு மகிமையுண்டாவதாக! இந்த ஆசீர்வாதமான ${year} ஆண்டு விழாவிற்கு உங்கள் அனைவரையும் மனமகிழ்ச்சியுடனும் அன்புடனும் வரவேற்கிறோம்.

“கர்த்தருடைய ஆலயத்திற்குப் போவோம் வாருங்கள் என்று எனக்குச் சொன்னபோது மகிழ்ச்சியாயிருந்தேன்.” — சங்கீதம் 122:1

“கிறிஸ்து தேவனுக்கு மகிமையுண்டாகும்படி உங்களை ஏற்றுக்கொண்டதுபோல, நீங்களும் ஒருவரையொருவர் ஏற்றுக்கொள்ளுங்கள்.” — ரோமர் 15:7

1. முதலாவதாக — சர்வவல்லமையுள்ள தேவனை வரவேற்பது: இந்த ${year} ஆம் ஆண்டு முழுவதும் நம்மைக் காத்து, வழிநடத்தி, இந்த மேடையில் நம்மை ஒன்றுகூடச் செய்த நமது ஆண்டவரும் இரட்சகருமான இயேசு கிறிஸ்துவுக்கே முதலிடத்தை அளிக்கிறோம். பரிசுத்த ஆவியானவர் இந்தக் கூடுகையின் ஒவ்வொரு தருணத்தையும் ஆளுகை செய்வாராக.

2. இரண்டாவதாக — எங்கள் அன்பிற்குரிய சபை போதகர் மற்றும் குடும்பத்தினர்: யேகோவா இரட்சணிய சபை போதகர், பாஸ்டர் Finny அவர்களையும் அவருடைய அன்புக் குடும்பத்தினரையும் மிகுந்த மரியாதையுடனும் சந்தோஷத்துடனும் வரவேற்கிறோம். அவர்களுடைய ஜெபம், ஆவிக்குரிய ஆலோசனை மற்றும் இளைஞர்கள்மீது வைத்துள்ள அன்பு இந்த ஊழியத்திற்குப் பலமான அடித்தளமாக உள்ளது.

3. மூன்றாவதாக — சபைக் கமிட்டி மற்றும் மூப்பர்கள்: சபையின் மூப்பர்களுக்கும் கமிட்டி உறுப்பினர்கள் அனைவருக்கும் எங்கள் மனமார்ந்த வரவேற்பு. உங்கள் ஆலோசனை, ஒத்துழைப்பு மற்றும் இளைய தலைமுறையை ஊக்குவிக்கும் ஆதரவு எங்களை மேலும் முன்னேற உந்துகிறது.

4. நான்காவதாக — YDM தலைவர்கள் மற்றும் ஒருங்கிணைப்பாளர்கள்: ஜெபத்துடனும் அர்ப்பணிப்புடனும் இந்த ஆண்டை வழிநடத்திய ${leaderCount || 'பல'} YDM தலைவர்கள் மற்றும் ஒருங்கிணைப்பாளர்களான ${leaders} ஆகியோரை அன்புடன் வரவேற்று கௌரவிக்கிறோம்.

5. ஐந்தாவதாக — பெற்றோர்கள், குடும்பங்கள் மற்றும் ஆதரவாளர்கள்: தங்கள் பிள்ளைகளை விசுவாசத்தோடு சபைக்கும் YDM கூடுகைகளுக்கும் அனுப்பி, ஜெபத்தாலும் தியாகத்தாலும் இந்த ஆண்டு விழாவைத் தாங்கும் அனைத்துப் பெற்றோர்களையும் சபை குடும்பங்களையும் மகிழ்ச்சியோடு வரவேற்கிறோம்.

6. ஆறாவதாக — மதிப்பிற்குரிய விருந்தினர்கள் மற்றும் நண்பர்கள்: இன்று நம்மோடு இணைந்துள்ள சிறப்பு விருந்தினர்கள், நலன்விரும்பிகள் மற்றும் நண்பர்கள் அனைவருக்கும் அன்பான வரவேற்பு. உங்கள் வருகை இந்த விழாவிற்கு நிறைவான சந்தோஷத்தையும் உற்சாகத்தையும் சேர்க்கிறது.

7. ஏழாவதாக — அனைத்து YDM உறுப்பினர்கள் மற்றும் குழந்தைகள்: எங்கள் YDM குடும்பத்தின் ${snapshot.memberCount} உறுப்பினர்களையும் குழந்தைகளையும் அன்புடன் வரவேற்கிறோம். இந்த ஆண்டில் ${snapshot.meetingCount} கூடுகை நாட்களில் ${snapshot.presentCount} வருகைகளும், ${snapshot.participantCount} பங்கேற்பாளர்களும், ${programs} வழியாக ${snapshot.answerCount} பதில்களும் பதிவாகியுள்ளன. மேலும் ${weekly} மற்றும் ${events} போன்ற நிகழ்வுகள் நம் விசுவாசத்தையும் ஐக்கியத்தையும் வளர்த்தன.

“கர்த்தர் உன்னை ஆசீர்வதித்து, உன்னைக் காக்கக்கடவர்; கர்த்தர் தம்முடைய முகத்தை உன்மேல் பிரகாசிக்கப்பண்ணி, உன்மேல் கிருபையாயிருக்கக்கடவர்.” — எண்ணாகமம் 6:24–25

இந்த ஆண்டு விழாவின் ஒவ்வொரு பாடலும், சாட்சியும், வேதவசன நிகழ்வும், செய்தியும் இயேசு கிறிஸ்துவின் நாமத்தை மட்டுமே மகிமைப்படுத்தட்டும். மீண்டும் ஒருமுறை உங்கள் அனைவரையும் மனப்பூர்வமாக வரவேற்கிறோம். ஆமென்.`

    return `கர்த்தருக்கு ஸ்தோத்திரம்! நன்றியும் தாழ்மையும் நிறைந்த இதயத்துடன் இந்த ${year} ஆண்டு விழா நன்றியுரையைச் சமர்ப்பிக்கிறேன்.

“எல்லாவற்றிற்கும் ஸ்தோத்திரஞ்செய்யுங்கள்; அப்படிச் செய்வதே கிறிஸ்து இயேசுவுக்குள் உங்களைக்குறித்துத் தேவனுடைய சித்தமாயிருக்கிறது.” — 1 தெசலோனிக்கேயர் 5:18

“எதைச் செய்தாலும், அதை மனுஷர்களுக்கென்று செய்யாமல், கர்த்தருக்கென்றே மனப்பூர்வமாய்ச் செய்யுங்கள்.” — கொலோசெயர் 3:23

1. 1வது நன்றி — சர்வவல்லமையுள்ள தேவனுக்கு: இந்த ${year} ஆம் ஆண்டு முழுவதும் கிருபையாலும் இரக்கத்தாலும் நம்மை வழிநடத்தி, பாதுகாத்து, இந்த ஆண்டு விழாவை ஆசீர்வாதமாக நடத்தி முடித்த நமது ஆண்டவரும் இரட்சகருமான இயேசு கிறிஸ்துவுக்கே முதலாவதாக எல்லா கனமும் மகிமையும் செலுத்துகிறோம்.

2. 2வது நன்றி — சபை போதகர் மற்றும் குடும்பத்தினருக்கு: எங்கள் அன்பிற்குரிய போதகர் பாஸ்டர் Finny அவர்களுக்கும் அவருடைய குடும்பத்தினருக்கும் மனமார்ந்த நன்றி. உங்கள் இடைவிடாத ஜெபம், ஆவிக்குரிய போதனை, பொறுமை மற்றும் வழிகாட்டுதல் YDM இளைஞர்களைக் கிறிஸ்துவில் உறுதியாக வளரச் செய்துள்ளன.

3. 3வது நன்றி — சபைக் கமிட்டி மற்றும் மூப்பர்களுக்கு: இந்த ஊழியத்திற்கான அனுமதி, வசதிகள், ஆலோசனை மற்றும் நடைமுறை ஆதரவை எப்போதும் வழங்கி வரும் சபை மூப்பர்களுக்கும் கமிட்டி உறுப்பினர்களுக்கும் எங்கள் ஆழ்ந்த நன்றியைத் தெரிவித்துக்கொள்கிறோம்.

4. 4வது நன்றி — சபை குடும்பங்கள் மற்றும் ஆண்டு விழா ஆதரவாளர்களுக்கு: YDM கூடுகைக் காணிக்கைகள், ஆண்டு விழா ஆதரவு மற்றும் அன்பான கொடைகளால் இந்த விழாவைப் பலப்படுத்திய ஒவ்வொரு சபை குடும்பத்திற்கும் மனமார்ந்த நன்றி.

5. 5வது நன்றி — YDM தலைவர்கள் மற்றும் பொறுப்பாளர்களுக்கு: ${leaders} ஆகிய எங்கள் தலைவர்கள், ஆலோசகர்கள் மற்றும் ஒருங்கிணைப்பாளர்களுக்கு விசேஷ நன்றி. மறைமுகமாக நீங்கள் செய்த திட்டமிடல், பயிற்சி, தொடர்பு மற்றும் ஜெப உழைப்பே இன்றைய அழகான நிகழ்ச்சியாக மலர்ந்துள்ளது.

6. 6வது நன்றி — பெற்றோர்கள் மற்றும் பாதுகாவலர்களுக்கு: தங்கள் பிள்ளைகளை ஊக்குவித்து, நேரம் தவறாமல் அனுப்பி, எல்லாப் போட்டிகளிலும் சேவைகளிலும் துணைநின்ற அனைத்துப் பெற்றோர்களுக்கும் இதயப்பூர்வமான நன்றி.

7. 7வது நன்றி — பாடகர் குழு, ஆசிரியர்கள் மற்றும் நிகழ்ச்சி பங்கேற்பாளர்களுக்கு: ${weekly} நிகழ்வுகளையும், ${programs} நிகழ்ச்சிகளையும் வழிநடத்தியவர்கள், பாடல், இசை, ஜெபம், சாட்சி மற்றும் வசன வாசிப்புகளில் பங்கேற்ற அனைவருக்கும் நன்றி.

8. 8வது நன்றி — திரைக்குப் பின்னால் சேவை செய்த தன்னார்வலர்களுக்கு: ஒலி, ஒளி, அலங்காரம், புகைப்படம், இருக்கை அமைப்பு, உணவு, போக்குவரத்து மற்றும் ஒவ்வொரு அமைதியான சேவையையும் செய்த அனைவருக்கும் நன்றி. “உங்கள் கிரியையையும், தமது நாமத்திற்காக நீங்கள் காண்பித்த அன்புள்ள பிரயாசத்தையும் மறந்துவிடுகிறதற்குத் தேவன் அநீதியுள்ளவரல்லவே.” — எபிரெயர் 6:10

9. 9வது நன்றி — அனைத்து YDM உறுப்பினர்கள், குழந்தைகள் மற்றும் விருந்தினர்களுக்கு: ${snapshot.memberCount} உறுப்பினர்கள், ${snapshot.meetingCount} கூடுகை நாட்களில் ${snapshot.presentCount} வருகைகள், ${snapshot.participantCount} பங்கேற்பாளர்கள், ${snapshot.answerCount} பதில்கள் மற்றும் ${events} போன்ற நிகழ்வுகளின் மூலம் இந்த ஆண்டை ஆசீர்வாதமாக்கிய அனைவருக்கும், இன்று வருகை தந்த விருந்தினர்கள் மற்றும் நண்பர்கள் அனைவருக்கும் மனமார்ந்த நன்றி.

“நாம் வேண்டிக்கொள்ளுகிறதற்கும் நினைக்கிறதற்கும் மிகவும் அதிகமாய் நமக்குள்ளே கிரியைசெய்கிற வல்லமையின்படியே, நமக்குச் செய்ய வல்லவராகிய அவருக்கு, கிறிஸ்து இயேசுவின் மூலமாய் சபையிலே தலைமுறை தலைமுறைக்கும் சதாகாலங்களிலும் மகிமை உண்டாவதாக.” — எபேசியர் 3:20–21

எல்லா மகிமையும் இயேசு கிறிஸ்துவுக்கே உரியது. தேவன் உங்கள் அனைவரையும் நிறைவாக ஆசீர்வதிப்பாராக. ஆமென்.`
  }

  if (kind === 'welcome') return `Praise the Lord! On behalf of Jehovah Salvation Church, Kollemcode, and the Youth Divine Movement, it is our privilege and joy to warmly welcome each one of you to this blessed ${year} Annual Day celebration.

“I was glad when they said unto me, Let us go into the house of the Lord.” — Psalm 122:1

“Welcome one another as Christ has welcomed you, for the glory of God.” — Romans 15:7

1. First — Welcoming the Presence of Almighty God: Above all, we honour and welcome the presence of our Lord and Saviour Jesus Christ, who kept, guided, and strengthened us throughout ${year}. May the Holy Spirit preside over every song, prayer, testimony, and word shared today.

2. Second — Our Beloved Church Pastor & Family: We respectfully and joyfully welcome our Church Pastor, Pastor Finny, and his dear family. Their fervent prayers, pastoral wisdom, gentle guidance, and unwavering love for the next generation continue to anchor this ministry in Christ.

3. Third — Church Committee & Elders: We extend a warm welcome to our respected Church Elders and Committee members. Your faithful stewardship, encouragement, and support create the foundation on which our youth ministry grows and serves.

4. Fourth — YDM Leaders & Coordinators: We warmly welcome and honour our ${leaderCount || 'dedicated'} YDM leaders, advisors, and coordinators—${leaders}. Your prayerful planning, example, and sacrificial labour throughout the year have guided our young people in unity and faith.

5. Fifth — Parents, Church Families & Sponsors: We gratefully welcome every parent and church family standing behind our young people. Thank you for entrusting your children to God’s house, encouraging their participation, and supporting this Annual Day with prayer and generosity.

6. Sixth — Honoured Guests, Friends & Well-Wishers: To every visiting guest, friend, and well-wisher joining us today, welcome! Your presence brings warmth, encouragement, and joyful fellowship to this special gathering.

7. Seventh — Every YDM Member & Child: We lovingly welcome all ${snapshot.memberCount} members and children of our YDM family. Across ${snapshot.meetingCount} meeting days, we recorded ${snapshot.presentCount} attendances, ${snapshot.participantCount} active participants, and ${snapshot.answerCount} answers through ${programs}. Weekly gatherings such as ${weekly}, together with memorable moments like ${events}, reflect God’s faithfulness among us.

“The Lord bless thee, and keep thee: the Lord make his face shine upon thee, and be gracious unto thee.” — Numbers 6:24–25

May every part of this ${year} Annual Day lift high the name of Jesus Christ and renew our calling to serve Him wholeheartedly. Once again, a very warm welcome to you all. Amen.`

  return `Praise the Lord! With deep gratitude and humility, it is my honour to deliver the Vote of Thanks for our ${year} YDM Annual Day celebration.

“In every thing give thanks: for this is the will of God in Christ Jesus concerning you.” — 1 Thessalonians 5:18

“And whatsoever ye do, do it heartily, as to the Lord, and not unto men.” — Colossians 3:23

1. 1st Thanking — Almighty God, Our Lord & Saviour Jesus Christ: First and foremost, we offer all praise, honour, and glory to Almighty God, whose grace carried us through ${year}, sustained our ministry, and crowned this Annual Day with His presence and peace.

2. 2nd Thanking — Our Beloved Church Pastor & Family: We extend our heartfelt gratitude to our Church Pastor, Pastor Finny, and his beloved family. Your constant prayers, sound spiritual counsel, patience, and steadfast belief in our young people remain the strength and blessing of YDM.

3. 3rd Thanking — Church Committee & Elders: We sincerely thank our respected Church Elders and Committee members for your continual guidance, encouragement, permissions, and practical support that enable the youth ministry to flourish throughout the year.

4. 4th Thanking — Church Families & Annual Day Sponsors: Our deep thanks go to every church family and generous sponsor who contributed faithfully through offerings, sponsorships, and kind support toward our meetings and this Annual Day celebration.

5. 5th Thanking — YDM Leaders, Advisors & Coordinators: We gratefully thank ${leaders} for your tireless behind-the-scenes planning, coordination, rehearsals, encouragement, and faithful stewardship. Every well-ordered moment today carries the mark of your dedication and prayer.

6. 6th Thanking — Parents & Guardians: Thank you to every parent and guardian who faithfully brought, encouraged, and prayed for your children throughout the year, inspiring them to love Scripture and grow in Christlike character.

7. 7th Thanking — Worship Team, Teachers & Program Participants: We warmly thank everyone who served through ${weekly}, prepared and conducted ${programs}, and ministered through songs, music, prayer, Scripture reading, testimonies, and stage presentations.

8. 8th Thanking — Technical, Stage & Hospitality Volunteers: A special thank you to every quiet servant who handled sound, lighting, decoration, photography, seating, refreshments, transport, and cleanup. “For God is not unrighteous to forget your work and labour of love, which ye have shewed toward his name.” — Hebrews 6:10

9. 9th Thanking — All YDM Members, Children, Guests & Friends: Finally, thank you to all ${snapshot.memberCount} members and beloved children—whose ${snapshot.presentCount} attendances across ${snapshot.meetingCount} meeting days, ${snapshot.participantCount} participants, ${snapshot.answerCount} answers, and fellowship memories such as ${events} enriched our year—and to every honoured guest and friend present today.

“Now unto him that is able to do exceeding abundantly above all that we ask or think, according to the power that worketh in us, Unto him be glory in the church by Christ Jesus throughout all ages, world without end. Amen.” — Ephesians 3:20–21

May the Lord richly bless each one of you and carry the fruit of today’s celebration into a bright, Christ-centred year ahead. All glory to Jesus Christ alone. Amen.`
}

function documentHtmlBase(title: string, kind: SpeechKind, language: Language, year: string, content: string) {
  const speechParagraphs = content.split(/\n\s*\n/).map(paragraph => `<p>${escapeHtml(paragraph)}</p>`).join('')
  const isWelcome = kind === 'welcome'
  const verse = language === 'ta'
    ? (isWelcome ? 'ஒருவரையொருவர் கிறிஸ்து ஏற்றுக்கொண்டதுபோல ஏற்றுக்கொள்ளுங்கள். — ரோமர் 15:7' : 'எல்லாவற்றிற்கும் ஸ்தோத்திரஞ்செய்யுங்கள். — 1 தெசலோனிக்கேயர் 5:18')
    : (isWelcome ? '“Welcome one another as Christ has welcomed you.” — Romans 15:7' : '“Give thanks in all circumstances.” — 1 Thessalonians 5:18')
  const paperStyles = isWelcome
    ? '.page{border-color:#8fd3bd!important;border-radius:30px 30px 8px 8px;background:linear-gradient(145deg,#edf9f5,#fff 32%)!important}.title{color:#064e3b!important}.kind,.ministry{color:#087f5b!important}.verse{border-left-color:#087f5b!important;background:#edf9f5!important;color:#064e3b!important}'
    : '.page{border-color:#dfb45d!important;background:linear-gradient(180deg,#fff 0,#fff 72%,#fff8ea)!important;box-shadow:inset 0 9px 0 #641b35}.title{color:#641b35!important;font-style:italic}.kind,.ministry{color:#a33d5c!important}.verse{border-left-color:#a33d5c!important;background:#fff8ea!important;color:#641b35!important}footer{justify-content:center!important;gap:80px}'
  const paragraphs = `<style>${paperStyles}</style><div class="verse">${escapeHtml(verse)}</div>${speechParagraphs}`
  const labels = language === 'ta' ? { praise: 'கர்த்தருக்கு ஸ்தோத்திரம்', year: 'ஆண்டு ஊழியம்', kind: kind === 'welcome' ? 'தொடக்க வரவேற்புரை' : 'நிறைவு நன்றியுரை', president: 'YDM தலைவர்', pastor: 'சபை போதகர்' } : { praise: 'Praise the Lord', year: 'Annual Ministry', kind: kind === 'welcome' ? 'Opening address' : 'Closing thanksgiving', president: 'YDM President', pastor: 'Church Pastor' }
  return `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><style>@page{size:A4 portrait;margin:15mm}*{box-sizing:border-box}body{margin:0;color:#172b24;font-family:Arial,sans-serif}.page{min-height:1040px;border:2px solid #e3bc62;padding:42px 50px;background:linear-gradient(180deg,#f4fbf7,#fff 28%)}header{text-align:center;border-bottom:1px solid #c7dfd4;padding-bottom:24px}.ministry{font-size:12px;font-weight:800;letter-spacing:2px;color:#087f5b;text-transform:uppercase}.praise{font:700 20px Georgia,serif;margin:15px 0 6px}.year{color:#9a7526;font-weight:800}.title{font:700 34px Georgia,serif;color:#071f19;margin:12px 0 0}.kind{font-size:12px;letter-spacing:2px;color:#087f5b;text-transform:uppercase}.content{padding-top:22px;font-size:15px;line-height:1.8;text-align:justify}.content p{margin:0 0 15px}.verse{margin:18px 0;padding:14px 18px;border-left:4px solid #e3bc62;background:#e8f5ef;color:#164f3d;font-style:italic}footer{display:flex;justify-content:space-between;margin-top:45px;padding-top:20px;color:#526c62;font-size:12px}.line{width:190px;border-top:1px solid #39534a;padding-top:8px;text-align:center}</style></head><body><main class="page"><header><div class="ministry">Jehovah Salvation Church · Youth Divine Movement</div><div class="praise">${labels.praise}</div><div class="year">${labels.year} · ${escapeHtml(year)}</div><h1 class="title">${escapeHtml(title)}</h1><div class="kind">${labels.kind}</div></header><section class="content">${paragraphs}</section><footer><div class="line">${labels.president}</div><div class="line">${labels.pastor}</div></footer></main></body></html>`
}

async function documentHtml(title: string, kind: SpeechKind, language: Language, year: string, content: string) {
  const isWelcome = kind === 'welcome'
  const blocks = content.split(/\n\s*\n/).map(item => item.trim()).filter(Boolean)
  const labels = language === 'ta'
    ? {
        ministry: 'யேகோவா இரட்சணிய சபை, கொல்லங்கோடு',
        movement: 'Youth Divine Movement',
        praise: 'கர்த்தருக்கு ஸ்தோத்திரம்',
        part: 'தொடர்ச்சி',
        president: 'YDM தலைவர்',
        pastor: 'சபை போதகர்',
        page: 'பக்கம்',
      }
    : {
        ministry: 'Jehovah Salvation Church, Kollemcode',
        movement: 'Youth Divine Movement',
        praise: 'Praise the Lord',
        part: 'Continued',
        president: 'YDM President',
        pastor: 'Church Pastor',
        page: 'Page',
      }
  const theme = isWelcome
    ? { ink: '#063d31', accent: '#0b7a5e', soft: '#eef8f4', gold: '#c9a24b', border: '#8ccbb7', marker: language === 'ta' ? 'ஆண்டு வரவேற்புரை' : 'OPENING ADDRESS' }
    : { ink: '#53182f', accent: '#8c2e50', soft: '#fdf6e9', gold: '#c99c3c', border: '#dfb96d', marker: language === 'ta' ? 'நிறைவு நன்றியுரை' : 'VOTE OF THANKS' }

  const renderBlock = (raw: string, isGreeting: boolean) => {
    if (isGreeting) return `<p class="greeting">${escapeHtml(raw)}</p>`
    if (raw.startsWith('“') || raw.startsWith('"')) {
      return `<blockquote>${escapeHtml(raw)}</blockquote>`
    }
    const numbered = /^(\d+)\.\s*([^:]+):\s*([\s\S]+)$/u.exec(raw)
    if (numbered) {
      return `<div class="point"><div class="point-head"><span class="point-num">${escapeHtml(numbered[1])}</span><span class="point-title">${escapeHtml(numbered[2].trim())}</span></div><p class="point-body">${escapeHtml(numbered[3].trim())}</p></div>`
    }
    return `<p>${escapeHtml(raw)}</p>`
  }

  const firstHeader = `<table class="letterhead"><tr>
      <td class="lh-logo"><img src="${escapeHtml(churchEmblem)}" alt="Church emblem"></td>
      <td class="lh-center">
        <div class="praise">${escapeHtml(labels.praise)}</div>
        <div class="church">${escapeHtml(labels.ministry)}</div>
        <div class="movement">${escapeHtml(labels.movement)} &middot; ${escapeHtml(year)}</div>
      </td>
      <td class="lh-logo lh-right"><img src="${escapeHtml(ydmLogo)}" alt="YDM logo"></td>
    </tr></table>
    <div class="gold-rule"></div>
    <div class="title-wrap">
      <div class="marker">${escapeHtml(theme.marker)}</div>
      <h1>${escapeHtml(title)}</h1>
    </div>`

  const nextHeader = `<table class="mini-header"><tr>
      <td><span class="mini-title">${escapeHtml(title)}</span> &middot; ${escapeHtml(labels.part)}</td>
      <td class="mini-right">${escapeHtml(labels.movement)} &middot; ${escapeHtml(year)}</td>
    </tr></table>
    <div class="gold-rule"></div>`

  const isTa = language === 'ta'
  const baseFont = isTa ? "'Noto Sans Tamil','Nirmala UI','Latha',Arial,sans-serif" : "'Segoe UI',Arial,sans-serif"
  const headingFont = isTa ? "'Noto Sans Tamil','Nirmala UI','Latha',Arial,sans-serif" : "Georgia,'Times New Roman',serif"
  const pdfStyles = `
    @page{size:A4 portrait;margin:0}
    *{box-sizing:border-box}
    body{margin:0;padding:0;background:#fff;color:#1f2f2a;font-family:${baseFont}}
    .page{position:relative;width:794px;height:1122px;padding:30px 44px 60px;overflow:hidden;background:#ffffff;border:2px solid ${theme.accent}}
    .inner-border{position:absolute;top:7px;right:7px;bottom:7px;left:7px;border:1px solid ${theme.gold};pointer-events:none}
    .page-content{position:relative}
    table{width:100%;border-collapse:collapse;table-layout:fixed}
    table.letterhead td{border:0;padding:0;vertical-align:middle}
    .lh-logo{width:70px;text-align:left}.lh-right{text-align:right}
    .lh-logo img{width:60px;height:60px;object-fit:contain;display:inline-block}
    .lh-center{text-align:center;padding:0 12px}
    .praise{font-size:${isTa ? '11.5px' : '10px'};font-weight:800;letter-spacing:${isTa ? '0' : '2px'};text-transform:${isTa ? 'none' : 'uppercase'};color:#8b6a1c;line-height:1.4}
    .church{margin-top:4px;font-family:${headingFont};font-size:${isTa ? '19px' : '18.5px'};font-weight:700;color:${theme.ink};line-height:1.3}
    .movement{margin-top:3px;font-size:10px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:${theme.accent}}
    table.mini-header td{border:0;padding:0 0 6px;font-size:11.5px;color:${theme.accent};vertical-align:middle;font-family:${baseFont}}
    .mini-title{font-weight:800;color:${theme.ink}}
    .mini-right{text-align:right;width:240px;color:#64748b !important;font-size:10px !important}
    .gold-rule{height:2px;background:${theme.gold};margin:10px 0 14px}
    .title-wrap{text-align:center;margin-bottom:14px}
    .marker{display:inline-block;padding:${isTa ? '6px 16px' : '4px 14px'};border-radius:4px;background:${theme.soft};border:1px solid ${theme.border};color:${theme.accent};font-size:${isTa ? '10.5px' : '9.5px'};font-weight:800;letter-spacing:${isTa ? '0' : '1.6px'};text-transform:${isTa ? 'none' : 'uppercase'};line-height:1.35}
    h1{margin:8px 0 0;color:${theme.ink};font-family:${headingFont};font-size:${isTa ? '25px' : '28px'};font-weight:700;line-height:1.3}
    .content{font-size:${isTa ? '12.5px' : '13px'};line-height:${isTa ? '1.7' : '1.62'};text-align:left}
    .greeting{margin:0 0 14px;padding:12px 16px;border-radius:6px;background:${theme.soft};color:${theme.ink};font-weight:700;font-size:${isTa ? '13px' : '13.5px'};line-height:${isTa ? '1.65' : '1.55'};text-align:left}
    p{margin:0 0 12px;color:#243530;text-align:${isTa ? 'left' : 'justify'};line-height:${isTa ? '1.7' : '1.62'}}
    blockquote{margin:0 0 13px;padding:11px 16px;border-left:4px solid ${theme.gold};background:${theme.soft};color:${theme.ink};font-family:${headingFont};font-style:${isTa ? 'normal' : 'italic'};font-size:${isTa ? '12px' : '12.8px'};line-height:${isTa ? '1.65' : '1.55'}}
    .point{margin:0 0 12px;padding:11px 16px;border:1px solid #d9e4df;border-left:3.5px solid ${theme.accent};border-radius:5px;background:#fcfdfd}
    .point-head{display:table;width:100%;margin-bottom:5px}
    .point-num{display:table-cell;width:26px;vertical-align:top;padding-top:1px;font-size:12px;font-weight:800;color:${theme.accent}}
    .point-title{display:table-cell;vertical-align:top;font-size:${isTa ? '12.8px' : '13.2px'};font-weight:800;color:${theme.ink};line-height:1.45}
    .point-body{margin:0;padding-left:26px;font-size:${isTa ? '12px' : '12.6px'};line-height:${isTa ? '1.68' : '1.58'};color:#2c3f39;text-align:${isTa ? 'left' : 'justify'}}
    table.page-footer{position:absolute;bottom:20px;left:44px;width:706px;border-top:1px solid #d5e2dc}
    table.page-footer td{border:0;padding:6px 0 2px;font-size:9.5px;color:#64748b}
    .pf-right{text-align:right;font-weight:700;color:${theme.accent} !important;width:110px}
  `

  // Measure real rendered heights in a hidden 794px iframe so no page overflows or leaves awkward gaps
  const INNER_H = 1122 - 4 - 30 - 60
  const SAFETY_PX = 14
  let firstMax = 880
  let nextMax = 990
  const blockMarkup = blocks.map((item, idx) => renderBlock(item, idx === 0))
  let blockHeights = blockMarkup.map(() => 64)

  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;height:1122px;border:0;opacity:0;pointer-events:none'
  document.body.appendChild(frame)
  try {
    const doc = frame.contentDocument
    if (doc) {
      doc.open()
      doc.write(`<!doctype html><html lang="${language}"><head><meta charset="utf-8"><style>${pdfStyles}</style></head><body><div class="page" style="height:auto;overflow:visible"><div class="page-content"><div data-m="first" style="display:flow-root">${firstHeader}</div><div data-m="next" style="display:flow-root">${nextHeader}</div><div class="content">${blockMarkup.map((html, idx) => `<div data-m-b="${idx}" style="display:flow-root">${html}</div>`).join('')}</div></div></div></body></html>`)
      doc.close()
      const h = (selector: string) => Math.ceil(doc.querySelector(selector)?.getBoundingClientRect().height || 0)
      const firstH = h('[data-m="first"]')
      const nextH = h('[data-m="next"]')
      if (firstH > 0) firstMax = INNER_H - firstH - SAFETY_PX
      if (nextH > 0) nextMax = INNER_H - nextH - SAFETY_PX
      blockHeights = blockMarkup.map((_, idx) => doc.querySelector(`[data-m-b="${idx}"]`)?.getBoundingClientRect().height || 64)
    }
  } finally {
    frame.remove()
  }

  const pages: string[][] = [[]]
  let used = 0
  const maxFor = (index: number) => (index === 0 ? firstMax : nextMax)
  blockMarkup.forEach((html, idx) => {
    const bh = blockHeights[idx]
    const pageIdx = pages.length - 1
    if (pages[pageIdx].length > 0 && used + bh > maxFor(pageIdx)) {
      pages.push([html])
      used = bh
    } else {
      pages[pageIdx].push(html)
      used += bh
    }
  })

  const totalPages = pages.length
  const renderedPages = pages.map((items, pageIndex) => {
    const isFirst = pageIndex === 0
    return `<article class="page">
      <div class="inner-border"></div>
      <div class="page-content">${isFirst ? firstHeader : nextHeader}<section class="content">${items.join('')}</section></div>
      <table class="page-footer"><tr>
        <td>${escapeHtml(labels.ministry)} &middot; ${escapeHtml(labels.movement)} ${escapeHtml(year)}</td>
        <td class="pf-right">${escapeHtml(labels.page)} ${pageIndex + 1} / ${totalPages}</td>
      </tr></table>
    </article>`
  }).join('')

  return `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><style>${pdfStyles}</style></head><body>${renderedPages}</body></html>`
}

export default function AdminAnnualSpeeches() {
  const [data, setData] = useState<AnnualData>(emptyData)
  const [year, setYear] = useState(currentYear)
  const [language, setLanguage] = useState<Language>('en')
  const [welcome, setWelcome] = useState('')
  const [thanks, setThanks] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const load = async () => { setLoading(true); setError(''); try { const [members, attendance, points, gallery, weekly, archives] = await Promise.all([getMembers(), getAttendance({ allYears: true }), getProgramPoints({ allYears: true }), getGallery(), getWeeklyPrograms(true), getYearArchives().catch(() => [])]); const byId = <T extends { id: string }>(items: T[]) => [...new Map(items.map(item => [item.id, item])).values()]; setData({ members: byId([...members, ...archives.flatMap(item => item.payload.members || [])]), attendance: byId([...attendance, ...archives.flatMap(item => item.payload.attendance || [])]), points: byId([...points, ...archives.flatMap(item => item.payload.points || [])]), gallery, weekly: byId([...weekly, ...archives.flatMap(item => item.payload.weekly || [])]) }) } catch { setData(emptyData); setError('Could not load annual speech data. Check the connection and try again.') } finally { setLoading(false) } }
  useEffect(() => { void load() }, [])
  const snapshot = useMemo(() => yearlySnapshot(data, year), [data, year])
  useEffect(() => { if (!snapshot.hasData) { setWelcome(''); setThanks('') } else { setWelcome(createModernSpeech('welcome', language, year, snapshot)); setThanks(createModernSpeech('thanks', language, year, snapshot)) }; setStatus('') }, [language, year, snapshot])
  const years = useMemo(() => unique([currentYear, ...data.attendance, ...data.points, ...data.gallery, ...data.weekly].map(item => typeof item === 'string' ? item : item.date.slice(0, 4))).sort().reverse(), [data])
  const download = async (kind: SpeechKind) => { const content = kind === 'welcome' ? welcome : thanks; const title = language === 'en' ? (kind === 'welcome' ? 'Year Welcome Speech' : 'Vote of Thanks') : (kind === 'welcome' ? 'ஆண்டு வரவேற்புரை' : 'நன்றியுரை'); if (!content.trim()) { setStatus('Add speech content before creating the PDF.'); return } setStatus('Creating PDF…'); try { await downloadHtmlPdf(await documentHtml(title, kind, language, year, content), `jsc-ydm-${year}-${kind}-${language}.pdf`, 'a4', '.page'); setStatus(`${title} PDF downloaded.`) } catch { setStatus('The PDF could not be created. Please try again.') } }
  const cards = [{ kind: 'welcome' as const, title: language === 'en' ? 'Year welcome speech' : 'ஆண்டு வரவேற்புரை', subtitle: language === 'en' ? 'A Spirit-filled opening address grounded in the selected year’s ministry records.' : 'தேர்ந்தெடுக்கப்பட்ட ஆண்டின் ஊழியப் பதிவுகளின் அடிப்படையிலான பரிசுத்த ஆவி நிறைந்த தொடக்க உரை.', value: welcome, setValue: setWelcome }, { kind: 'thanks' as const, title: language === 'en' ? 'Vote of thanks' : 'நன்றியுரை', subtitle: language === 'en' ? 'A gracious closing thanksgiving recognising ministry, leaders and participation.' : 'ஊழியம், தலைவர்கள் மற்றும் பங்கேற்பை மதிக்கும் நன்றியுள்ள நிறைவு உரை.', value: thanks, setValue: setThanks }]
  return <section className="soft-card" aria-labelledby="annual-speeches-title">
    <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex items-start gap-3"><span className="admin-section-art admin-section-art-light shrink-0"><img src={annualDocumentsArtwork} alt="" /></span><div><p className="eyebrow">Annual ministry documents</p><h2 id="annual-speeches-title" className="mt-1 text-2xl font-black">Welcome speech &amp; vote of thanks</h2><p className="mt-1 max-w-3xl text-sm text-slate-500">Prepared from saved annual ministry activity. Private contact and identity details are never included.</p></div></div><button type="button" className="secondary-dark-btn" disabled={loading} onClick={() => void load()}><RefreshCw size={17} /> Refresh data</button></div>
    <div className="mt-5 grid gap-3 sm:grid-cols-[180px_220px_1fr]"><label className="field-label">Annual year<select className="field" value={year} onChange={event => setYear(event.target.value)}>{years.map(value => <option key={value} value={value}>{value}</option>)}</select></label><label className="field-label">PDF language<select className="field" value={language} onChange={event => setLanguage(event.target.value as Language)}><option value="en">English</option><option value="ta">தமிழ்</option></select></label><div className="self-end rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900"><Languages className="mr-2 inline" size={16} />Changing year or language regenerates both editable speeches.</div></div>
    {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {loading ? <p role="status" className="mt-6 text-sm text-slate-500">Preparing annual speeches…</p> : !error && !snapshot.hasData ? <p className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">No ministry data is recorded for {year}. Add attendance, programs, gallery events or weekly ministry data before creating speeches.</p> : !error && <><div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[['Members', snapshot.memberCount], ['Meeting days', snapshot.meetingCount], ['Present records', snapshot.presentCount], ['Program answers', snapshot.answerCount]].map(([label, value]) => <div key={label} className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4"><p className="text-xs font-bold uppercase tracking-[.12em] text-slate-500">{label}</p><p className="mt-1 text-2xl font-black">{value}</p></div>)}</div><div className="mt-6 grid gap-5 xl:grid-cols-2">{cards.map(card => <article key={card.kind} className="rounded-3xl border border-slate-200 bg-slate-50 p-4 sm:p-5"><h3 className="text-xl font-black">{card.title}</h3><p className="mt-1 min-h-10 text-sm text-slate-500">{card.subtitle}</p><label className="field-label mt-4">Editable speech<textarea className="field min-h-[28rem] resize-none leading-7" value={card.value} onChange={event => card.setValue(event.target.value)} /></label><button type="button" className="primary-btn mt-4 w-full justify-center sm:w-auto" onClick={() => void download(card.kind)}><Download size={17} /> Download {card.title} PDF</button></article>)}</div></>}
    {status && <p role="status" className="mt-4 text-sm font-semibold text-emerald-800">{status}</p>}
  </section>
}
