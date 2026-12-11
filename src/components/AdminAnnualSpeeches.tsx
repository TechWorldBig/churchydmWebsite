import { useEffect, useMemo, useState } from 'react'
import { Download, Languages, RefreshCw } from 'lucide-react'
import { getAttendance, getGallery, getMembers, getProgramPoints, getWeeklyPrograms } from '../data/api'
import { downloadHtmlPdf } from '../data/pdf'
import annualDocumentsArtwork from '../assets/admin-annual-documents.jpg'
import type { AttendanceRecord, GalleryPhoto, Member, ProgramPoint, WeeklyProgram } from '../data/memberStore'
import ydmLogo from '../assets/jsc-ydm-logo-certificate.png'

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
  const leaders = data.members.filter(member => { const role = member.role.toLowerCase(); return role && !role.includes('member') && !role.includes('children') })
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
  const programs = joinNames(snapshot.programs, language === 'en' ? 'Bible learning and youth activities' : 'வேதாகமக் கற்றல் மற்றும் இளைஞர் நிகழ்ச்சிகள்')
  const weekly = joinNames(snapshot.weeklyPrograms, language === 'en' ? 'our weekly worship and fellowship gatherings' : 'வாராந்திர ஆராதனை மற்றும் ஐக்கியக் கூடுகைகள்')
  const events = joinNames(snapshot.eventHighlights, language === 'en' ? 'our ministry gatherings and fellowship moments' : 'ஊழியக் கூடுகைகள் மற்றும் ஐக்கிய நிகழ்வுகள்')
  const leaderCount = snapshot.leaders.length
  const activityCount = snapshot.programs.length + snapshot.weeklyPrograms.length
  const eventCount = snapshot.eventHighlights.length

  if (language === 'ta') {
    if (kind === 'welcome') return `கர்த்தருடைய பரிசுத்த நாமத்தில் உங்கள் அனைவருக்கும் அன்பான வரவேற்பு!

“கிறிஸ்து தேவனுக்கு மகிமையுண்டாகும்படி உங்களை ஏற்றுக்கொண்டதுபோல, நீங்களும் ஒருவரையொருவர் ஏற்றுக்கொள்ளுங்கள்.” — ரோமர் 15:7

யெகோவா இரட்சிப்பின் சபை, Youth Divine Movement சார்பாக நடைபெறும் இந்த ${year} ஆண்டு விழாவிற்கு வருகை தந்துள்ள எங்கள் அன்பிற்குரிய போதகர் பாஸ்டர் ஃபின்னி அவர்களையும், அவரது குடும்பத்தினரையும், சபைக் குழுவினரையும், பெற்றோர்களையும், சிறப்பு விருந்தினர்களையும், நண்பர்களையும், இளைஞர்களையும் மகிழ்ச்சியுடன் வரவேற்கிறோம். உங்கள் வருகை இந்தச் சந்திப்பிற்கு அர்த்தத்தையும் மகிழ்ச்சியையும் சேர்க்கிறது.

இந்த நாள் ஒரு நிகழ்ச்சியின் தொடக்கம் மட்டுமல்ல; தேவன் கடந்த ஆண்டு முழுவதும் நம்மை வழிநடத்திய கிருபையை நினைவுகூரும் தருணம். ${snapshot.meetingCount} கூடுகைகளில் ${snapshot.presentCount} வருகைகள் பதிவாகி, ${snapshot.participantCount} பேர் ஊழியச் செயல்பாடுகளில் பங்கேற்றுள்ளனர். ஒவ்வொரு எண்ணிற்குப் பின்னாலும் ஒரு ஜெபம், ஒரு சாட்சி, ஒரு வளர்ச்சி இருக்கிறது.

எங்கள் சபைப் போதகரின் ஜெப ஆதரவு, சபைக் குழுவினரின் ஊக்கம், ${leaderCount || 'பல'} YDM தலைவர்கள் மற்றும் ஒருங்கிணைப்பாளர்களின் அர்ப்பணிப்பு வழிநடத்தல்—இவை அனைத்தும் இளைஞர்கள் கிறிஸ்துவில் வேரூன்றி, தங்கள் வரங்களை அறிந்து, ஒன்றுபட்டு சேவை செய்ய உதவியுள்ளன. பெயர்களின் பட்டியலைவிட, அவர்கள் உருவாக்கிய விசுவாசம், ஒற்றுமை, சேவை மனமே இந்த நாளின் உண்மையான சாட்சி.

இந்த ஆண்டில் நடைபெற்ற ${activityCount || 'பல'} வேதாகமக் கற்றல், ஜெபம், ஆராதனை மற்றும் திறன் வளர்ப்பு நிகழ்ச்சிகள் வழியாக ${snapshot.answerCount} பதில்கள் அளிக்கப்பட்டன. மேலும் ${eventCount || 'பல'} சிறப்பு ஐக்கிய அனுபவங்கள், இளைஞர்கள் வேதாகமத்தை அறிந்துகொள்வதோடு மட்டுமல்லாமல், நட்பு, பொறுப்பு, தைரியம், ஒற்றுமை, சேவை மனம் ஆகியவற்றில் வளர உதவின.

அன்பான இளைஞர்களே, இந்த மேடை உங்களுக்கானது. உங்கள் குரலும், உங்கள் திறமையும், உங்கள் சாட்சியும் தேவனுடைய ராஜ்யத்தில் மதிப்புடையவை. இன்று நீங்கள் பார்க்க வரவில்லை; கிறிஸ்துவின் அன்பை அனுபவித்து, பகிர்ந்து, புதிய அர்ப்பணிப்புடன் முன்னேற வந்திருக்கிறீர்கள்.

இந்த ஆண்டு விழாவின் ஒவ்வொரு பாடலும், சாட்சியும், வேதாகம நிகழ்ச்சியும், உரையும் இயேசு கிறிஸ்துவை உயர்த்தட்டும். பரிசுத்த ஆவியானவர் நம் இதயங்களை ஒன்றிணைத்து, இந்த நாளை நம்பிக்கை நிறைந்த புதிய தொடக்கமாக மாற்றுவாராக. மீண்டும் ஒருமுறை, உங்கள் அனைவரையும் மனமகிழ்ச்சியுடன் வரவேற்கிறோம். கர்த்தர் உங்களை ஆசீர்வதிப்பாராக. ஆமென்.`

    return `கர்த்தருக்கு ஸ்தோத்திரம்! நன்றியுள்ள இதயத்துடன் இந்த நன்றியுரையை சமர்ப்பிக்கிறேன்.

“வார்த்தையினாலாவது கிரியையினாலாவது நீங்கள் எதைச் செய்தாலும், அதையெல்லாம் கர்த்தராகிய இயேசுவின் நாமத்தினாலே செய்து, அவர் முன்னிலையில் பிதாவாகிய தேவனை ஸ்தோத்திரியுங்கள்.” — கொலோசெயர் 3:17

இந்த ${year} ஆண்டு விழாவை அழகாக நிறைவு செய்ய உதவிய ஒவ்வொருவரையும் நன்றியுடன் நினைவுகூரும் நேரம் இது. நமது திறமையை விட பெரிய கிருபையையும், நமது திட்டத்தை விட சிறந்த வழிநடத்துதலையும் தந்த ஆண்டவராகிய இயேசு கிறிஸ்துவுக்கே முதலாவதாக எல்லா கனமும் மகிமையும் செலுத்துகிறோம்.

எங்கள் அன்பிற்குரிய சபைப் போதகர் பாஸ்டர் ஃபின்னி அவர்களுக்கும் அவரது குடும்பத்தினருக்கும் மனமார்ந்த நன்றி. உங்கள் ஜெபம், ஆவிக்குரிய ஆலோசனை, பொறுமை மற்றும் இளைஞர்கள்மீது வைத்துள்ள நம்பிக்கை இந்த ஊழியத்தின் உறுதியான அடித்தளமாக உள்ளது. சபைக் குழுவினரின் ஒத்துழைப்பு, அனுமதி மற்றும் நடைமுறை உதவிக்கும் எங்கள் ஆழ்ந்த நன்றி.

${leaders} ஆகிய எங்கள் YDM தலைவர்கள் மற்றும் ஒருங்கிணைப்பாளர்களுக்கு விசேஷ நன்றி. பலருக்குத் தெரியாமல் செய்த திட்டமிடல், நேரம், தொடர்பு, பயிற்சி மற்றும் ஜெப உழைப்புதான் இன்று நாம் கண்ட ஒழுங்கான நிகழ்ச்சியாக மலர்ந்துள்ளது.

எங்கள் ${snapshot.memberCount} YDM உறுப்பினர்களுக்கும் இதயப்பூர்வமான நன்றி. ${snapshot.meetingCount} கூடுகைகளில் ${snapshot.presentCount} வருகைகள், ${snapshot.participantCount} செயலில் ஈடுபட்டவர்கள், ${programs} வழியாக அளிக்கப்பட்ட ${snapshot.answerCount} பதில்கள்—இவை வெறும் பதிவுகள் அல்ல; உங்கள் விசுவாசம், ஒழுக்கம் மற்றும் வளர்ச்சியின் சாட்சிகள்.

${weekly} நிகழ்ச்சிகளை வழிநடத்தியவர்களுக்கும், ${events} போன்ற நினைவான தருணங்களை உருவாக்கியவர்களுக்கும், பாடல், இசை, ஜெபம், அலங்காரம், ஒலி, ஒளி, புகைப்படம், உணவு, போக்குவரத்து மற்றும் மேடைப் பணிகளில் அமைதியாக சேவை செய்த ஒவ்வொரு கரத்திற்கும் நன்றி. பெயர் சொல்லப்படாத சேவையையும் தேவன் மறப்பதில்லை.

பெற்றோர்கள், விருந்தினர்கள், சபை விசுவாசிகள், நண்பர்கள் மற்றும் நலன்விரும்பிகள் அனைவருக்கும் நன்றி. உங்கள் வருகையும் ஊக்கமும் எங்கள் இளைஞர்களுக்கு மிகப்பெரிய பரிசு. இன்று பெற்ற ஆசீர்வாதத்தை நாளைய சேவையாக மாற்றிக் கொள்வோம். எல்லா மகிமையும் இயேசு கிறிஸ்துவுக்கே. கர்த்தர் உங்கள் அனைவரையும் நிறைவாக ஆசீர்வதிப்பாராக. ஆமென்.`
  }

  if (kind === 'welcome') return `Praise the Lord, and a heartfelt welcome to every one of you!

“Welcome one another as Christ has welcomed you, for the glory of God.” — Romans 15:7

On behalf of Jehovah Salvation Church and the Youth Divine Movement, it is our joy to welcome our beloved Church Pastor, Pastor Finny and his family, the Church Committee, parents, honoured guests, friends, and every young person gathered for our ${year} Annual Day. Your presence gives this celebration warmth, meaning, and fellowship.

Today is more than the opening of a programme. It is a moment to recognise the grace that carried us through the year. Across ${snapshot.meetingCount} meeting days, we recorded ${snapshot.presentCount} attendances and saw ${snapshot.participantCount} people take part in ministry activities. Behind every number is a prayer, a story, and a step of growth.

We are grateful for the prayerful covering of our Pastor, the encouragement of the Church Committee, and the committed guidance of ${leaderCount || 'many'} YDM leaders and coordinators. More important than a list of names is the fruit of their service: young people rooted in Scripture, confident in their gifts, and learning to serve as one family in Christ.

Across ${activityCount || 'many'} Bible-learning, prayer, worship, and talent-building activities, our young people completed ${snapshot.answerCount} answers. Along with ${eventCount || 'several'} special fellowship experiences, these moments shaped more than knowledge; they built courage, friendship, responsibility, unity, and a heart for service.

To every young person: this gathering belongs to you. Your voice, your gift, and your testimony matter in God’s kingdom. You are not here only to watch a programme; you are here to encounter Christ, encourage one another, and step forward with renewed purpose.

May every song, testimony, Bible presentation, and word spoken today point us to Jesus. May the Holy Spirit unite our hearts and make this Annual Day a fresh beginning filled with faith and hope. Once again, we welcome you with great joy. May God bless you. Amen.`

  return `Praise the Lord. With grateful hearts, we offer this vote of thanks.

“Whatever you do, in word or deed, do everything in the name of the Lord Jesus, giving thanks to God the Father through him.” — Colossians 3:17

As our ${year} Annual Day draws to a close, we pause to honour the people whose faith, time, and quiet service made this celebration possible. Above all, we give glory to our Lord Jesus Christ, whose grace has been greater than our ability and whose guidance has been better than our plans.

Our sincere thanks go to our beloved Church Pastor, Pastor Finny, and his family. Your prayers, spiritual counsel, patience, and confidence in the next generation give this ministry a strong foundation. We also thank every member of the Church Committee for creating room, offering practical support, and standing with our young people.

We warmly thank our YDM leaders and coordinators—${leaders}. The planning, calls, rehearsals, encouragement, and prayer that happened away from the spotlight are what became the order and beauty we witnessed today.

To all ${snapshot.memberCount} members of our YDM family: thank you. ${snapshot.presentCount} attendances across ${snapshot.meetingCount} meeting days, ${snapshot.participantCount} active participants, and ${snapshot.answerCount} answers through ${programs} are not merely statistics; they are evidence of your faithfulness, discipline, and growth.

Thank you to everyone who led ${weekly}, helped create memories through ${events}, and served through music, prayer, decoration, sound, lighting, photography, food, transport, and stage support. Some service is visible and some is known only to God, but none of it is forgotten.

To our parents, guests, church family, friends, and well-wishers: your presence and encouragement are precious gifts to our young people. Let us carry today’s blessing into tomorrow’s service. All glory belongs to Jesus Christ alone. May God richly bless every one of you. Amen.`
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

function documentHtml(title: string, kind: SpeechKind, language: Language, year: string, content: string) {
  const isWelcome = kind === 'welcome'
  const paragraphs = content.split(/\n\s*\n/).filter(Boolean)
  const splitAt = Math.ceil(paragraphs.length / 2)
  const pages = [paragraphs.slice(0, splitAt), paragraphs.slice(splitAt)]
  const labels = language === 'ta'
    ? { ministry: 'யெகோவா இரட்சிப்பின் சபை · Youth Divine Movement', part: 'தொடர்ச்சி' }
    : { ministry: 'Jehovah Salvation Church · Youth Divine Movement', part: 'Continued' }
  const theme = isWelcome
    ? { ink: '#073f35', accent: '#0c8f73', soft: '#eaf8f4', line: '#8bcfbd', marker: 'WELCOME' }
    : { ink: '#5d1831', accent: '#a33d5c', soft: '#fff6e4', line: '#d9ad4d', marker: 'THANK YOU' }
  const renderParagraphs = (items: string[], pageIndex: number) => items.map((paragraph, index) => {
    const isVerse = pageIndex === 0 && index === 1
    return isVerse ? `<blockquote>${escapeHtml(paragraph)}</blockquote>` : `<p>${escapeHtml(paragraph)}</p>`
  }).join('')
  const renderedPages = pages.map((items, index) => `<main class="page page-${index + 1}">
    <div class="topline"><span>${escapeHtml(labels.ministry)}</span><span>${escapeHtml(year)}</span></div>
    ${index === 0 ? `<header><img src="${ydmLogo}" width="70" height="70" alt=""><div class="marker">${theme.marker}</div><h1>${escapeHtml(title)}</h1><div class="rule"></div></header>` : `<header class="continuation"><img src="${ydmLogo}" width="44" height="44" alt=""><div><div class="part">${escapeHtml(labels.part)}</div><h2>${escapeHtml(title)}</h2></div></header>`}
    <section class="content">${renderParagraphs(items, index)}</section>
    ${index === 0 ? `<div class="page-number">01</div>` : ''}
    ${index === 1 ? '<div class="page-number">02</div>' : ''}
  </main>`).join('')
  return `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><style>
    @page{size:A4 portrait;margin:0}*{box-sizing:border-box}body{margin:0;background:#fff;color:#24312d;font-family:${language === 'ta' ? "'Noto Sans Tamil', 'Latha', Arial" : "Arial, sans-serif"}}
    .page{position:relative;width:794px;min-height:1060px;padding:34px 56px 48px;overflow:hidden;background:linear-gradient(145deg,${theme.soft} 0,#fff 27%,#fff 100%);border:1px solid ${theme.line};page-break-after:always}
    .page:before{content:'';position:absolute;right:-90px;top:-110px;width:260px;height:260px;border:34px solid ${theme.line};border-radius:50%;opacity:.24}.page-2:before{left:-110px;right:auto;top:auto;bottom:-120px}
    .topline{position:relative;z-index:1;display:flex;justify-content:space-between;padding-bottom:12px;border-bottom:1px solid ${theme.line};color:${theme.accent};font-size:10px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase}
    header{position:relative;z-index:1;text-align:center;padding:24px 0 18px}header img{object-fit:contain}.marker{margin:8px 0 4px;color:${theme.accent};font-size:10px;font-weight:900;letter-spacing:3px}h1{margin:5px 0;color:${theme.ink};font:700 38px/1.12 Georgia,serif}.rule{width:54px;height:4px;margin:16px auto 0;border-radius:9px;background:${theme.accent}}
    .continuation{display:flex;align-items:center;gap:16px;text-align:left;border-bottom:1px solid ${theme.line};padding:18px 0}.continuation h2{margin:3px 0 0;color:${theme.ink};font:700 24px/1.2 Georgia,serif}.part{color:${theme.accent};font-size:10px;font-weight:900;letter-spacing:2px;text-transform:uppercase}
    .content{position:relative;z-index:1;padding-top:14px;font-size:${language === 'ta' ? '14.5px' : '15px'};line-height:${language === 'ta' ? '1.82' : '1.72'};text-align:left}.content p{margin:0 0 17px}.content p:first-child{color:${theme.ink};font:700 ${language === 'ta' ? '18px' : '19px'}/1.6 Georgia,serif}blockquote{margin:2px 0 20px;padding:14px 18px;border-left:4px solid ${theme.accent};background:${theme.soft};color:${theme.ink};font:italic 15px/1.65 Georgia,serif}
    .page-number{position:absolute;right:56px;bottom:24px;color:${theme.accent};font:800 11px Georgia,serif;letter-spacing:1px}
  </style></head><body>${renderedPages}</body></html>`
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
  const load = async () => { setLoading(true); setError(''); try { const [members, attendance, points, gallery, weekly] = await Promise.all([getMembers(), getAttendance({ allYears: true }), getProgramPoints({ allYears: true }), getGallery(), getWeeklyPrograms(true)]); setData({ members, attendance, points, gallery, weekly }) } catch { setData(emptyData); setError('Could not load annual speech data. Check the connection and try again.') } finally { setLoading(false) } }
  useEffect(() => { void load() }, [])
  const snapshot = useMemo(() => yearlySnapshot(data, year), [data, year])
  useEffect(() => { if (!snapshot.hasData) { setWelcome(''); setThanks('') } else { setWelcome(createModernSpeech('welcome', language, year, snapshot)); setThanks(createModernSpeech('thanks', language, year, snapshot)) }; setStatus('') }, [language, year, snapshot])
  const years = useMemo(() => unique([currentYear, ...data.attendance, ...data.points, ...data.gallery, ...data.weekly].map(item => typeof item === 'string' ? item : item.date.slice(0, 4))).sort().reverse(), [data])
  const download = async (kind: SpeechKind) => { const content = kind === 'welcome' ? welcome : thanks; const title = language === 'en' ? (kind === 'welcome' ? 'Year Welcome Speech' : 'Vote of Thanks') : (kind === 'welcome' ? 'ஆண்டு வரவேற்புரை' : 'நன்றியுரை'); if (!content.trim()) { setStatus('Add speech content before creating the PDF.'); return } setStatus('Creating PDF…'); try { await downloadHtmlPdf(documentHtml(title, kind, language, year, content), `jsc-ydm-${year}-${kind}-${language}.pdf`, 'a4', '.page'); setStatus(`${title} PDF downloaded.`) } catch { setStatus('The PDF could not be created. Please try again.') } }
  const cards = [{ kind: 'welcome' as const, title: language === 'en' ? 'Year welcome speech' : 'ஆண்டு வரவேற்புரை', subtitle: language === 'en' ? 'A Spirit-filled opening address grounded in the selected year’s ministry records.' : 'தேர்ந்தெடுக்கப்பட்ட ஆண்டின் ஊழியப் பதிவுகளின் அடிப்படையிலான பரிசுத்த ஆவி நிறைந்த தொடக்க உரை.', value: welcome, setValue: setWelcome }, { kind: 'thanks' as const, title: language === 'en' ? 'Vote of thanks' : 'நன்றியுரை', subtitle: language === 'en' ? 'A gracious closing thanksgiving recognising ministry, leaders and participation.' : 'ஊழியம், தலைவர்கள் மற்றும் பங்கேற்பை மதிக்கும் நன்றியுள்ள நிறைவு உரை.', value: thanks, setValue: setThanks }]
  return <section className="soft-card" aria-labelledby="annual-speeches-title">
    <div className="flex flex-wrap items-start justify-between gap-4"><div className="flex items-start gap-3"><span className="admin-section-art admin-section-art-light shrink-0"><img src={annualDocumentsArtwork} alt="" /></span><div><p className="eyebrow">Annual ministry documents</p><h2 id="annual-speeches-title" className="mt-1 text-2xl font-black">Welcome speech &amp; vote of thanks</h2><p className="mt-1 max-w-3xl text-sm text-slate-500">Prepared from saved annual ministry activity. Private contact and identity details are never included.</p></div></div><button type="button" className="secondary-dark-btn" disabled={loading} onClick={() => void load()}><RefreshCw size={17} /> Refresh data</button></div>
    <div className="mt-5 grid gap-3 sm:grid-cols-[180px_220px_1fr]"><label className="field-label">Annual year<select className="field" value={year} onChange={event => setYear(event.target.value)}>{years.map(value => <option key={value} value={value}>{value}</option>)}</select></label><label className="field-label">PDF language<select className="field" value={language} onChange={event => setLanguage(event.target.value as Language)}><option value="en">English</option><option value="ta">தமிழ்</option></select></label><div className="self-end rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900"><Languages className="mr-2 inline" size={16} />Changing year or language regenerates both editable speeches.</div></div>
    {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
    {loading ? <p role="status" className="mt-6 text-sm text-slate-500">Preparing annual speeches…</p> : !error && !snapshot.hasData ? <p className="mt-6 rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">No ministry data is recorded for {year}. Add attendance, programs, gallery events or weekly ministry data before creating speeches.</p> : !error && <><div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[['Members', snapshot.memberCount], ['Meeting days', snapshot.meetingCount], ['Present records', snapshot.presentCount], ['Program answers', snapshot.answerCount]].map(([label, value]) => <div key={label} className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4"><p className="text-xs font-bold uppercase tracking-[.12em] text-slate-500">{label}</p><p className="mt-1 text-2xl font-black">{value}</p></div>)}</div><div className="mt-6 grid gap-5 xl:grid-cols-2">{cards.map(card => <article key={card.kind} className="rounded-3xl border border-slate-200 bg-slate-50 p-4 sm:p-5"><h3 className="text-xl font-black">{card.title}</h3><p className="mt-1 min-h-10 text-sm text-slate-500">{card.subtitle}</p><label className="field-label mt-4">Editable speech<textarea className="field min-h-[28rem] resize-none leading-7" value={card.value} onChange={event => card.setValue(event.target.value)} /></label><button type="button" className="primary-btn mt-4 w-full justify-center sm:w-auto" onClick={() => void download(card.kind)}><Download size={17} /> Download {card.title} PDF</button></article>)}</div></>}
    {status && <p role="status" className="mt-4 text-sm font-semibold text-emerald-800">{status}</p>}
  </section>
}
