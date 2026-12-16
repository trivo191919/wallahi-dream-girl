const body = document.querySelector('body')
const menuWrapper = document.querySelector('.menu-wrapper')
const menu = menuWrapper.querySelector('.menu')
const METHODS_PER_PAGE = 6
let currentMethodsPage = 0
let person = 'Guest'
const videoWrapper = document.querySelector('.video-wrapper')
const video = document.querySelector('#video')
const classicVideoSource = video.querySelector('source')?.getAttribute('src') || video.getAttribute('src') || video.currentSrc || ''
const welcomeWrapper = document.querySelector('.welcome-wrapper')
const itemDescription = document.querySelector('.item-description')
const main = document.querySelector('main')
const loginPanel = document.querySelector('#login-panel')
const talkPanel = document.querySelector('#talk-panel')
const talkStatus = document.querySelector('#talk-status')
const talkNotificationToggle = document.querySelector('#talk-notification-toggle')
const talkMessages = document.querySelector('#talk-messages')
const talkOnlineList = document.querySelector('#talk-online-list')
const talkOnlineCount = document.querySelector('#talk-online-count')
const talkForm = document.querySelector('#talk-form')
const talkInput = document.querySelector('#talk-input')
const talkImageInput = document.querySelector('#talk-image-input')
const talkReplying = document.querySelector('#talk-replying')
const talkReplyingLabel = document.querySelector('#talk-replying-label')
let pendingTalkReply = null
const updatesOverlay = document.querySelector('#updates-overlay')
const updatesLog = document.querySelector('#updates-log')
const archivesOverlay = document.querySelector('#archives-overlay')
const archivesSidebar = document.querySelector('#archives-sidebar')
const archivesPage = document.querySelector('#archives-page')
const settingsOverlay = document.querySelector('#settings-overlay')
const settingsSidebar = document.querySelector('#settings-sidebar')
const settingsOptions = document.querySelector('#settings-options')
const loginForm = document.querySelector('#login-form')
const loginUser = document.querySelector('#login-user')
const loginPass = document.querySelector('#login-pass')
const loginMessage = document.querySelector('#login-message')
const userLabel = document.querySelector('#user-label')
const access = document.querySelector('#access-yes')
const announceOpen = document.querySelector('#announce-open')
const announceForm = document.querySelector('#announce-form')
const announceInput = document.querySelector('#announce-input')
const announceStatus = document.querySelector('#announce-status')
const announcementBanner = document.querySelector('#announcement-banner')
const announcementText = document.querySelector('#announcement-text')
const accessGate = document.querySelector('#access-gate')
const accessStatus = document.querySelector('#access-status')
const accessRetry = document.querySelector('#access-retry')
const accessSubmit = document.querySelector('#access-submit')
const accessReset = document.querySelector('#access-reset')
const accessUid = document.querySelector('#access-uid')
const accessFacts = document.querySelector('#access-facts')
const sourceSetupPanel = document.querySelector('#source-setup')
const infoOverlay = document.querySelector('#info-overlay')
const infoTitle = document.querySelector('#info-title')
const infoContent = document.querySelector('#info-content')

const trivoURLlink = `${window.WAVE_WELCOME_SOURCE}/gh/trivo191919/wallahi-dream-girl@latest`
const videoAssetBase = `${window.WAVE_VIDEO_SOURCE}/gh/emanoelqueiroz/persona-3-menu@latest`

const audio = new Audio(`${videoAssetBase}/sounds/menu.mp3`)

 const firebaseConfig = {
  apiKey: "AIzaSyDM9pqr3elR66riVeas5T5SxOkbJZqycHw",
  authDomain: "databaseformeia.firebaseapp.com",
  databaseURL: "https://databaseformeia-default-rtdb.firebaseio.com",
  projectId: "databaseformeia",
  storageBucket: "databaseformeia.firebasestorage.app",
  messagingSenderId: "553276720127",
  appId: "1:553276720127:web:e45b9cc87c8d7d58eb5dca",
  measurementId: "G-83MK8SJN03"
};

let chatDatabase
let chatUser
let chatStarted = false
let activeDM = null
const dmConversations = new Map()
let publicTalkLines = []
const knownMessageKeys = new Set()
let dmInboxListenerStarted = false
let firebaseReady
let siteAccessApproved = false
let talkNotificationsEnabled = true
try {
    talkNotificationsEnabled = localStorage.getItem('wave-talk-notifications-disabled') !== 'true'
} catch {}

function updateTalkNotificationToggle() {
    talkNotificationToggle.textContent = talkNotificationsEnabled
        ? 'Disable notifications'
        : 'Enable notifications'
    talkNotificationToggle.setAttribute('aria-pressed', String(!talkNotificationsEnabled))
}

updateTalkNotificationToggle()

function colorForUid(uid) {
    let hash = 0
    for (const character of uid || 'guest') {
        hash = (hash * 31 + character.charCodeAt(0)) >>> 0
    }
    return `hsl(${hash % 360} 85% 70%)`
}

async function requestTalkNotificationPermission() {
    if (!talkNotificationsEnabled || !('Notification' in window) || Notification.permission !== 'default') return
    try {
        await Notification.requestPermission()
    } catch (error) {
        console.warn('Could not request notification permission:', error)
    }
}

function notifyTalkMessage(message, key) {
    if (panicActive || !talkNotificationsEnabled || !('Notification' in window) || Notification.permission !== 'granted') return

    const notification = new Notification('New Talk message', {
        body: `${message.name || 'Guest'}: ${message.text}`,
        tag: `wave-talk-${key}`,
    })
    notification.addEventListener('click', () => {
        window.focus()
        notification.close()
    })
}

function hasUidBypass() {
    return Boolean(window.WAVE_DEV?.uidBypass)
}

function syncAccessGate() {
    if (hasUidBypass()) {
        siteAccessApproved = true
        accessGate.hidden = true
        return
    }
    accessGate.hidden = siteAccessApproved || !sourceSetupPanel.hidden
}

accessGate.addEventListener('click', event => event.stopPropagation())
new MutationObserver(syncAccessGate).observe(sourceSetupPanel, {
    attributes: true,
    attributeFilter: ['hidden'],
})
syncAccessGate()

const firebaseScriptLoads = new Map()
function loadFirebaseCompat(src) {
    if (firebaseScriptLoads.has(src)) return firebaseScriptLoads.get(src)

    const loading = new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = src
        script.onload = () => resolve()
        script.onerror = () => {
            script.remove()
            firebaseScriptLoads.delete(src)
            reject(new Error('Could not load Firebase SDK'))
        }
        document.head.append(script)
    })
    firebaseScriptLoads.set(src, loading)
    return loading
}

async function loadFirebaseCompatWithFallback(filename) {
    const sources = [
        `https://www.gstatic.com/firebasejs/13.5.1/${filename}`,
        `https://unpkg.com/firebase@13.5.1/${filename}`,
    ]
    let lastError
    for (const src of sources) {
        try {
            await loadFirebaseCompat(src)
            return
        } catch (error) {
            lastError = error
            console.warn(`Firebase SDK source failed (${src}):`, error)
        }
    }
    throw lastError || new Error(`Could not load Firebase SDK file: ${filename}`)
}

async function getFirebaseDatabase() {
    if (!firebaseReady) {
        firebaseReady = (async () => {
            await loadFirebaseCompatWithFallback('firebase-app-compat.js')
            await loadFirebaseCompatWithFallback('firebase-auth-compat.js')
            await loadFirebaseCompatWithFallback('firebase-database-compat.js')
            // The app script only loads after source selection; pause before Firebase setup.
            await new Promise(resolve => setTimeout(resolve, 1000))
            if (firebase.apps.length) return firebase.app()
            try {
                return firebase.initializeApp(firebaseConfig)
            } catch (error) {
                // Another initialization may have completed while this one was starting.
                if (firebase.apps.length) return firebase.app()
                throw error
            }
        })().catch(error => {
            firebaseReady = null
            alert(error)
            throw error
        })
    }
    const app = await firebaseReady
    return firebase.database(app)
}

let approvalListenerStarted = false
let uidRequestSubmitted = false
let uidRequestInProgress = false
let uidRequestRetryTimer

function scheduleUIDRequestRetry() {
    if (uidRequestRetryTimer) return
    uidRequestRetryTimer = setTimeout(() => {
        uidRequestRetryTimer = null
        initializeSiteAccess()
    }, 5000)
}

function isUIDApproved(value, uid) {
    if (value === true) return true
    if (!value || typeof value !== 'object') return false
    const approvalFlag = value.approved === true || value.accepted === true
    const uidMatches = typeof value.uid !== 'string' || value.uid === uid
    return approvalFlag && uidMatches
}

function showUIDVerification(uid, snapshot, error = '') {
    const record = snapshot?.val() ?? null
    const recordUid = record && typeof record === 'object' ? record.uid : undefined
    accessFacts.textContent = [
        `Current UID: ${uid || 'unavailable'}`,
        `Database lookup: people/${uid || '(UID unavailable)'}`,
        `Snapshot exists: ${snapshot ? snapshot.exists() : 'not checked'}`,
        `Stored record: ${JSON.stringify(record)}`,
        `Record UID field: ${recordUid === undefined ? '(not present)' : recordUid}`,
        `Stored UID field matches current UID: ${recordUid === undefined ? 'not stored' : recordUid === uid}`,
        `UID lookup: queried people/${uid || '(UID unavailable)'}`,
        `Approved by current rules: ${isUIDApproved(record, uid)}`,
        `Checked at: ${new Date().toLocaleString()}`,
        `Verification error: ${error || 'none'}`,
    ].join('\n')
}

let approvalCheckInProgress = false
async function verifySiteAccess() {
    if (hasUidBypass()) {
        siteAccessApproved = true
        syncAccessGate()
        return
    }
    if (!chatUser || siteAccessApproved || approvalCheckInProgress) return
    approvalCheckInProgress = true
    try {
        const database = await getFirebaseDatabase()
        const snapshot = await database.ref(`people/${chatUser.uid}`).once('value')
        const approval = snapshot.val()
        siteAccessApproved = isUIDApproved(approval, chatUser.uid)
        showUIDVerification(chatUser.uid, snapshot)
        accessStatus.textContent = siteAccessApproved
            ? 'Access approved'
            : 'Access is not approved yet; checking again in 5 seconds.'
        accessRetry.hidden = true
        syncAccessGate()
    } catch (error) {
        showUIDVerification(chatUser.uid, null, error.message)
        accessStatus.textContent = `Could not check approval: ${error.message}. Retrying in 5 seconds.`
        accessRetry.hidden = false
        scheduleUIDRequestRetry()
    } finally {
        approvalCheckInProgress = false
    }
}


async function submitUIDRequest() {
    if (!chatUser || uidRequestSubmitted || uidRequestInProgress) return

    uidRequestInProgress = true
    accessSubmit.disabled = true
    accessSubmit.hidden = false
    accessStatus.textContent = 'Submitting your UID for approval…'
    try {
        const database = await getFirebaseDatabase()
        await database.ref(`approvalRequests/${chatUser.uid}`).set({
            uid: chatUser.uid,
            requestedAt: firebase.database.ServerValue.TIMESTAMP,
        })
        uidRequestSubmitted = true
        clearTimeout(uidRequestRetryTimer)
        uidRequestRetryTimer = null
        accessSubmit.hidden = true
        accessStatus.textContent = 'UID submitted. Waiting for approval.'
        } catch (error) {
        const code = error?.code || 'unknown error'
        accessStatus.textContent = `Could not submit UID (${code}): ${error.message}. Retrying in 5 seconds.`
        scheduleUIDRequestRetry()
    } finally {
        uidRequestInProgress = false
        accessSubmit.disabled = false
    }
}

async function initializeSiteAccess() {
    if (hasUidBypass()) {
        siteAccessApproved = true
        accessRetry.hidden = true
        accessSubmit.hidden = true
        syncAccessGate()
        return
    }
    accessRetry.hidden = true
    accessSubmit.hidden = true
    if (!uidRequestSubmitted) accessStatus.textContent = 'Checking your approval…'

    try {
        const database = await getFirebaseDatabase()
        const auth = firebase.auth(firebase.app())
        const credential = auth.currentUser
            ? { user: auth.currentUser }
            : await auth.signInAnonymously()
        chatUser = credential.user
        accessUid.textContent = chatUser.uid
        if (!uidRequestSubmitted) accessSubmit.hidden = false

        const approvalRef = database.ref(`people/${chatUser.uid}`)
        if (!approvalListenerStarted) {
            approvalListenerStarted = true
                        approvalRef.on('value', snapshot => {
                if (hasUidBypass()) {
                    siteAccessApproved = true
                    accessStatus.textContent = 'Access approved'
                    accessRetry.hidden = true
                    syncAccessGate()
                    return
                }
                const approval = snapshot.val()
                siteAccessApproved = isUIDApproved(approval, chatUser.uid)
                showUIDVerification(chatUser.uid, snapshot)
                if (siteAccessApproved) {
                    accessStatus.textContent = 'Access approved'
                } else if (!uidRequestInProgress && !uidRequestSubmitted) {
                    accessStatus.textContent = 'Access is not approved yet; checking again in 5 seconds.'
                }
                accessRetry.hidden = true
                syncAccessGate()
            }, error => {
                approvalListenerStarted = false
                if (hasUidBypass()) {
                    siteAccessApproved = true
                    syncAccessGate()
                    return
                }
                siteAccessApproved = false
                showUIDVerification(chatUser.uid, null, error.message)
                accessStatus.textContent = `Could not check approval: ${error.message}`
                accessRetry.hidden = false
                scheduleUIDRequestRetry()
                syncAccessGate()
            })

        }

        await submitUIDRequest()
    } catch (error) {
        accessStatus.textContent = `Could not connect or submit UID: ${error.message}. Retrying in 5 seconds.`
        accessUid.textContent = chatUser?.uid || 'UID unavailable'
        showUIDVerification(chatUser?.uid, null, error.message)

        accessRetry.hidden = false
        scheduleUIDRequestRetry()
        syncAccessGate()
    }
}

accessRetry.addEventListener('click', initializeSiteAccess)
accessSubmit.addEventListener('click', submitUIDRequest)
accessReset.addEventListener('click', async () => {
    accessReset.disabled = true
    accessStatus.textContent = 'Resetting your saved UID session…'
    try {
        const database = await getFirebaseDatabase()
        await firebase.auth(firebase.app()).signOut()
        database.goOffline()
        window.location.reload()
    } catch (error) {
        accessStatus.textContent = `Could not reset the UID session: ${error.message}`
        accessReset.disabled = false
    }
})
document.querySelector('#talk-image-button').addEventListener('click', () => talkImageInput.click())
document.querySelector('#talk-reply-cancel').addEventListener('click', () => {
    pendingTalkReply = null
    talkReplying.hidden = true
})
talkImageInput.addEventListener('change', () => {
    const file = talkImageInput.files?.[0]
    if (file && !file.type.startsWith('image/')) {
        talkStatus.textContent = 'Choose an image file.'
        talkImageInput.value = ''
    } else if (file && file.size > 1_500_000) {
        talkStatus.textContent = 'Images must be 1.5 MB or smaller.'
        talkImageInput.value = ''
    }
})

function makeTalkLine(message, own = false) {
    const line = document.createElement('li')
    const name = document.createElement('strong')
    name.textContent = `${own ? 'You' : message.name || 'Guest'} `
    const uidLabel = document.createElement('span')
    uidLabel.className = 'talk-online-uid'
    uidLabel.textContent = message.uid ? `[${message.uid.slice(0, 8)}] ` : ''
    if (message.uid) uidLabel.style.color = colorForUid(message.uid)
    line.append(name, uidLabel)

    if (message.reply && typeof message.reply === 'object') {
        const quote = document.createElement('span')
        quote.className = 'talk-message-reply'
        quote.textContent = `Replying to ${message.reply.name || 'Guest'}: ${message.reply.text || 'Image'}`
        line.append(quote)
    }

    if (typeof message.text === 'string' && message.text) {
        const text = document.createElement('span')
        text.textContent = message.text
        line.append(text)
    }
    if (typeof message.image === 'string' && /^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(message.image)) {
        const image = document.createElement('img')
        image.className = 'talk-message-image'
        image.src = message.image
        image.alt = 'Image attachment'
        line.append(image)
    }

    const meta = document.createElement('span')
    meta.className = 'talk-message-meta'
    const sentAt = Number(message.createdAt)
    if (Number.isFinite(sentAt) && sentAt > 0) {
        const timestamp = document.createElement('time')
        timestamp.className = 'talk-message-time'
        timestamp.dateTime = new Date(sentAt).toISOString()
        timestamp.textContent = new Date(sentAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
        meta.append(timestamp)
    }
    const replyButton = document.createElement('button')
    replyButton.type = 'button'
    replyButton.className = 'talk-reply-button'
    replyButton.textContent = 'Reply'
    replyButton.addEventListener('click', () => {
        pendingTalkReply = {
            uid: message.uid || '',
            name: message.name || (own ? person : 'Guest'),
            text: message.text || 'Image',
        }
        talkReplyingLabel.textContent = `Replying to ${pendingTalkReply.name}: ${pendingTalkReply.text}`
        talkReplying.hidden = false
        talkInput.focus()
    })
    meta.append(replyButton)
    line.append(meta)
    return line
}

function showTalkConversation(user = null) {
    activeDM = user
    const isDM = Boolean(user)
    document.querySelector('#talk-public-channel').setAttribute('aria-current', String(!isDM))
    document.querySelector('#talk-title').textContent = isDM ? `@ ${user.name}` : '# Public chat'
    talkInput.placeholder = isDM ? `Message @${user.name}` : 'Message # public-chat'
    talkMessages.replaceChildren()

    if (isDM) {
        const history = dmConversations.get(user.uid) || []
        history.forEach(message => talkMessages.append(makeTalkLine(message, message.own)))
    } else {
        talkMessages.replaceChildren(...publicTalkLines)
    }
    talkMessages.scrollTop = talkMessages.scrollHeight

    document.querySelectorAll('.talk-online-user').forEach(button => {
        button.setAttribute('aria-current', String(button.dataset.uid === user?.uid))
    })
    talkInput.focus()
}

function storeDMMessage(uid, message) {
    const conversation = dmConversations.get(uid) || []
    conversation.push(message)
    dmConversations.set(uid, conversation)
    if (activeDM?.uid === uid) {
        talkMessages.append(makeTalkLine(message, message.own))
        talkMessages.scrollTop = talkMessages.scrollHeight
    }
}

async function initializeChat() {
    if (chatStarted) return
    chatStarted = true
    talkStatus.textContent = 'Connecting to chat…'

    try {
        chatDatabase = await getFirebaseDatabase()
        const auth = firebase.auth(firebase.app())
        chatUser = auth.currentUser || (await auth.signInAnonymously()).user
        if (!dmInboxListenerStarted) {
            dmInboxListenerStarted = true
            chatDatabase.ref(`talk/dms/${chatUser.uid}`).on('child_added', snapshot => {
                const message = snapshot.val()
                const senderUid = typeof message?.uid === 'string' ? message.uid : ''
                if (senderUid && senderUid !== chatUser.uid && (typeof message.text === 'string' || typeof message.image === 'string')) {
                    storeDMMessage(senderUid, {
                        ...message,
                        uid: senderUid,
                        name: message.name || 'Guest',
                        own: false,
                    })
                }
                snapshot.ref.remove().catch(error => console.warn('Could not remove delivered DM:', error))
            }, error => {
                talkStatus.textContent = `Could not load DMs: ${error.message}`
                dmInboxListenerStarted = false
            })
        }
        const messagesRef = chatDatabase.ref('talk/messages')
        const messagesQuery = messagesRef.orderByChild('createdAt').limitToLast(100)
        knownMessageKeys.clear()
        const initialMessages = await messagesQuery.once('value')

        function createTalkMessageLine(snapshot) {
            const message = snapshot.val()
            if (!message || (typeof message.text !== 'string' && typeof message.image !== 'string')) return null
            const uid = typeof message.uid === 'string' ? message.uid : ''
            const line = makeTalkLine({ ...message, uid })
            return { line, message, uid }
        }

        publicTalkLines = []
        initialMessages.forEach(snapshot => {
            knownMessageKeys.add(snapshot.key)
            const rendered = createTalkMessageLine(snapshot)
            if (rendered) publicTalkLines.push(rendered.line)
        })
        if (!activeDM) talkMessages.replaceChildren(...publicTalkLines)
        talkMessages.scrollTop = talkMessages.scrollHeight

        chatDatabase.ref('talk/presence').on('value', snapshot => {
            const users = []
            snapshot.forEach(userSnapshot => {
                const user = userSnapshot.val()
                if (user) users.push({ uid: userSnapshot.key, name: user.name || 'Guest' })
            })
            talkOnlineCount.textContent = users.length
            talkOnlineList.replaceChildren(...users.map(user => {
                const entry = document.createElement('li')
                const button = document.createElement('button')
                button.type = 'button'
                button.className = 'talk-online-user'
                button.dataset.uid = user.uid
                button.setAttribute('aria-current', String(activeDM?.uid === user.uid))
                button.title = 'Click to send a direct message'
                const dot = document.createElement('span')
                dot.className = 'talk-online-dot'
                const name = document.createElement('span')
                name.className = 'talk-online-name'
                name.textContent = user.name
                const uid = document.createElement('span')
                uid.className = 'talk-online-uid'
                uid.textContent = user.uid.slice(0, 8)
                uid.style.color = colorForUid(user.uid)
                button.append(dot, name, uid)
                button.addEventListener('click', () => {
                    if (user.uid === chatUser.uid) {
                        talkStatus.textContent = 'Choose another online user to start a DM.'
                        return
                    }
                    showTalkConversation(user)
                })
                entry.append(button)
                return entry
            }))
        }, error => {
            talkStatus.textContent = `Could not load online users: ${error.message}`
        })

        const connectedRef = chatDatabase.ref('.info/connected')
        connectedRef.on('value', snapshot => {
            if (snapshot.val() !== true) return
            const presenceRef = chatDatabase.ref(`talk/presence/${chatUser.uid}`)
            presenceRef.onDisconnect().remove()
            presenceRef.set({
                name: person,
                connectedAt: firebase.database.ServerValue.TIMESTAMP,
            })
        })

        messagesQuery.on('child_added', snapshot => {
                if (knownMessageKeys.has(snapshot.key)) return
                knownMessageKeys.add(snapshot.key)

                const rendered = createTalkMessageLine(snapshot)
                if (!rendered) return
                publicTalkLines.push(rendered.line)
                if (!activeDM) {
                    talkMessages.append(rendered.line)
                    talkMessages.scrollTop = talkMessages.scrollHeight
                }
                talkStatus.textContent = 'Connected'

                if (rendered.uid && rendered.uid !== chatUser.uid) {
                    notifyTalkMessage(rendered.message, snapshot.key)
                }
            }, error => {
                talkStatus.textContent = `Could not load messages: ${error.message}`
            })
    } catch (error) {
        chatStarted = false
        talkStatus.textContent = `Could not connect to chat: ${error.message}`
    }
}

let announcementExpiryTimer
async function initializeAnnouncements() {
    const database = await getFirebaseDatabase()
    database.ref('announcements/current').on('value', snapshot => {
        const announcement = snapshot.val()
        clearTimeout(announcementExpiryTimer)

        if (!announcement || typeof announcement.text !== 'string' ||
            !Number.isFinite(announcement.expiresAt) || announcement.expiresAt <= Date.now()) {
            announcementBanner.hidden = true
            return
        }

        announcementText.textContent = announcement.text
        announcementBanner.hidden = false
        announcementExpiryTimer = setTimeout(() => {
            announcementBanner.hidden = true
        }, announcement.expiresAt - Date.now())
    }, error => {
        announceStatus.textContent = `Could not load announcements: ${error.message}`
    })
}

const MUSIC_OPTIONS = [
    //it goes from 0 1 2 3 4
    {
        title: 'Rendevous (Mili)',
        description: 'Why are you so desperate, for control?',
        url: `${trivoURLlink}/song/Mili%20-%20Rendezvous%20[Limbus%20Company].mp3`,
    },
    {
        title: 'Styx Helix(Instrumental)',
        description: 'Oh, please don’t let me die',
        url: `${trivoURLlink}/song/STYX%20HELIX%EF%BC%88instrumental%EF%BC%89.mp3`,
    },
    {
        title: 'Iron Lotus (Instrumental)',
        description: 'I AM FIRE, BURN THOSE WHO DARE TO CARE FOR ME',
        // only song has lyrics lololo
        url: `${trivoURLlink}/song/Library%20of%20Ruina%20-%20Iron%20Lotus%20(Instrumental).mp3`,
        lrc: `${trivoURLlink}/lyrics/iron-lotus.lrc`,
    },
    {
        title: 'Threats Of The Ocean Sea',
        description: 'Primordial Wyrm as awakened!',
        url: `${trivoURLlink}/TOTOF.mp3`,
    },
    {
        title: 'Before the Hard Day',
        description: 'when the fourth trumpet appears',
        url: `${trivoURLlink}/Before.mp3`,
    },
    {
        title: 'Children Of The City',
        description: 'Oh, its time for another vendetta.',
        url: `${trivoURLlink}/cotc.mp3`,
    },
    {
        title: 'Color Your Night',
        description: 'Two hands meet at zenith',
        url: `${trivoURLlink}/cyn.mp3`,
    },
    {
        title: 'Crystallized',
        description: 'My heart, my words, my self, my voices, my love!',
        url: `${trivoURLlink}/crystal.mp3`,
    },
    {
        title: 'Paper Bouquet INSTRUMENTAL',
        description: 'Every piece we made is my treasure.',
        url: `${trivoURLlink}/paperbouquet.mp3`,
    },
    {
        title: 'In Heck We live, Lament.',
        description: 'Lament, if you wanted me to live!',
        url: `${trivoURLlink}/lament.mp3`,
    },
]

// crossOrigin must be set BEFORE src, otherwise the visualizer can't read the audio
const bgMusic = new Audio()
bgMusic.crossOrigin = 'anonymous'
bgMusic.src = MUSIC_OPTIONS[5].url

const ADVANCED_STYLE_DEFAULTS = {
    siteFont: 'auto',
    menuFontSize: 40,
    panelOpacity: 100,
    cornerRadius: 0,
    backdropBlur: 0,
    customCss: '',
}

const DEFAULT_SETTINGS = {
    rememberLogin: true,
    backgroundMusic: true,
    accentColor: '#68fcfe',
    uiStyle: 'classic', //or classic
    videoOpacity: 100,
    largeMenu: false,
    highContrast: false,
    reducedMotion: false,
    theme: 'merged',
    background: 'default',
    backgroundUrl: '',
    musicVolume: 100,
    soundEffects: true,
    showClock: true,
    showBattery: true,
    panicKey: true,
    showSubtitles: true,
    subtitleX: null, // saved box position (fraction of the window); null = default spot
    subtitleY: null,
    subtitleW: 520,  // saved box width in px; text size scales with it
    ...ADVANCED_STYLE_DEFAULTS,
}

let settings = { ...DEFAULT_SETTINGS }
try {
    settings = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('wave-settings') || '{}') }
} catch {}

const SETTING_CATEGORIES = [
    {
        title: 'General',
        settings: [
            { key: 'rememberLogin', label: 'Remember login', description: 'Keep your selected login in this browser.', type: 'checkbox' },
            { key: 'showClock', label: 'Show clock', description: 'Display the clock in the corner.', type: 'checkbox' },
            { key: 'showBattery', label: 'Show battery', description: 'Display battery information when available.', type: 'checkbox' },
            { key: 'panicKey', label: 'Panic key', description: 'Press Shift + ` to toggle a blank screen and pause media.', type: 'checkbox' },
        ],
    },
    {
        title: 'Audio',
        settings: [
            { key: 'backgroundMusic', label: 'Background music', description: 'Mute or unmute the current track.', type: 'checkbox' },
            { key: 'musicVolume', label: 'Music volume', description: 'Adjust background music volume.', type: 'range', min: 0, max: 100, suffix: '%' },
            { key: 'soundEffects', label: 'Menu sounds', description: 'Play a sound when navigating.', type: 'checkbox' },
        ],
    },
    {
        title: 'Subtitles',
        settings: [
            { key: 'showSubtitles', label: 'Show subtitles', description: 'Show lyrics while a song that has them is playing.', type: 'checkbox' },
            { key: 'subtitleEdit', label: 'Move & resize subtitles', description: 'Closes settings so you can drag the box and its corner handle. Your spot is saved.', type: 'button', buttonLabel: 'Edit subtitle box', action: () => startSubtitleEdit() },
        ],
    },
    {
        title: 'Appearance',
        settings: [
            { key: 'uiStyle', label: 'UI style', description: 'Choose the layout.', type: 'select', options: [['classic', 'Legacy'], ['merged', 'Lobotomy Corporation']] },
            { key: 'theme', label: 'Color theme', description: 'Choose a color palette for the interface.', type: 'select', options: [['default', 'Default'], ['ocean', 'Ocean'], ['rose', 'Rose'], ['gold', 'Gold']] },
            { key: 'accentColor', label: 'Legacy menu accent', description: 'Color for legacy menu buttons.', type: 'select', options: [['#68fcfe', 'Wave'], ['#ffb6d9', 'Pink'], ['#5390A6', 'Mint'], ['#F2DF33', 'Gold']] },
        ],
    },
    {
        title: 'Background',
        settings: [
            { key: 'background', label: 'Background', description: 'Use the default, a preset, or a custom image URL.', type: 'select', options: [['default', 'Default'], ['dark', 'Dark'], ['ocean', 'Ocean'], ['sunset', 'Sunset'], ['image', 'Custom image']] },
            { key: 'backgroundUrl', label: 'Custom image URL', description: 'HTTPS or HTTP image URL; select Custom image above to use it.', type: 'url' },
            { key: 'videoOpacity', label: 'Background brightness', description: 'Adjust the visibility of the background.', type: 'range', min: 0, max: 100, suffix: '%' },
        ],
    },
    {
        title: 'Accessibility',
        settings: [
            { key: 'largeMenu', label: 'Larger menu text', description: 'Makes main menu text bigger.', type: 'checkbox' },
            { key: 'highContrast', label: 'High contrast menu', description: 'Adds an outline to menu text.', type: 'checkbox' },
            { key: 'reducedMotion', label: 'Reduce motion', description: 'Reduces animations and transitions.', type: 'checkbox' },
        ],
    },
    {
        title: 'Advanced',
        settings: [
            { key: 'siteFont', label: 'Site font', description: 'Choose the main typeface used across the site.', type: 'select', options: [['auto', 'Use UI default'], ['serif', 'Classic serif'], ['sans', 'Sans serif'], ['mono', 'Monospace'], ['impact', 'Impact display']] },
            { key: 'menuFontSize', label: 'Main menu text size', description: 'Set the main navigation text size in pixels.', type: 'range', min: 20, max: 64, suffix: 'px' },
            { key: 'panelOpacity', label: 'Panel opacity', description: 'Adjust the settings, archives, and update panel backgrounds.', type: 'range', min: 0, max: 100, suffix: '%' },
            { key: 'cornerRadius', label: 'Panel corner radius', description: 'Round the corners of dialogs and panels.', type: 'range', min: 0, max: 28, suffix: 'px' },
            { key: 'backdropBlur', label: 'Settings backdrop blur', description: 'Blur the page behind the Settings panel.', type: 'range', min: 0, max: 20, suffix: 'px' },
            { key: 'customCss', label: 'Custom CSS', description: 'Advanced: write site-wide CSS overrides. Stored only in this browser.', type: 'textarea' },
        ],
    },
]

function saveSettings() {
    try {
        localStorage.setItem('wave-settings', JSON.stringify(settings))
        if (!settings.rememberLogin) localStorage.removeItem('wave-saved-user')
    } catch {}
}

const customCssStyle = document.createElement('style')
customCssStyle.id = 'wave-custom-css'

function applySettings() {
    const cinematic = settings.uiStyle === 'merged'
    const siteFonts = {
        serif: '"Times New Roman", serif',
        sans: 'Arial, Helvetica, sans-serif',
        mono: 'ui-monospace, SFMono-Regular, Consolas, monospace',
        impact: 'Impact, "Arial Narrow", sans-serif',
    }
    document.body.style.setProperty('--wave-accent', settings.accentColor)
    document.body.style.setProperty('--settings-site-font', settings.siteFont === 'auto'
        ? (cinematic ? siteFonts.impact : siteFonts.serif)
        : siteFonts[settings.siteFont] || siteFonts.serif)
    document.body.style.setProperty('--settings-panel-color', cinematic ? '#111611' : '#241333')
    const menuFontSize = Number(settings.menuFontSize) || 40
    document.body.style.setProperty('--settings-menu-size', `${settings.largeMenu ? Math.max(48, menuFontSize) : menuFontSize}px`)
    document.body.style.setProperty('--settings-panel-opacity', `${Number(settings.panelOpacity) || 100}%`)
    document.body.style.setProperty('--settings-corner-radius', `${Number(settings.cornerRadius) || 0}px`)
    document.body.style.setProperty('--settings-backdrop-blur', `${Number(settings.backdropBlur) || 0}px`)
    customCssStyle.textContent = typeof settings.customCss === 'string' ? settings.customCss : ''
    document.head.append(customCssStyle)
    document.body.classList.toggle('settings-merged-ui', cinematic)
    document.body.classList.toggle('settings-large-menu', settings.largeMenu)
    document.body.classList.toggle('settings-high-contrast', settings.highContrast)
    document.body.classList.toggle('settings-reduced-motion', settings.reducedMotion)
    document.body.dataset.theme = ['ocean', 'rose', 'gold'].includes(settings.theme) ? settings.theme : 'default'
    document.querySelector('#site-clock').hidden = !settings.showClock
    document.querySelector('#battery-label').hidden = !settings.showBattery
    document.querySelector('.battery-bar').hidden = !settings.showBattery
    bgMusic.muted = !settings.backgroundMusic
    bgMusic.volume = Math.max(0, Math.min(1, (Number(settings.musicVolume) || 0) / 100))
    if (!settings.soundEffects) audio.pause()

    const backgrounds = {
        dark: 'linear-gradient(135deg, #080a10, #202634)',
        ocean: 'linear-gradient(135deg, #061c2b, #126477)',
        sunset: 'linear-gradient(135deg, #24102e, #b14e44)',
    }
    let imageUrl = ''
    try {
        const url = new URL(settings.backgroundUrl)
        if (url.protocol === 'https:' || url.protocol === 'http:') imageUrl = url.href
    } catch {}
    const customBackground = backgrounds[settings.background] ||
        (settings.background === 'image' && imageUrl ? `url(${JSON.stringify(imageUrl)})` : '')
    videoWrapper.style.backgroundImage = customBackground
    videoWrapper.style.setProperty('--background-brightness', String(Number(settings.videoOpacity) / 100))
    videoWrapper.style.opacity = customBackground ? String(Number(settings.videoOpacity) / 100) : ''
    videoWrapper.classList.toggle('custom-background', Boolean(customBackground))
    video.style.opacity = String(Number(settings.videoOpacity) / 100)

    const source = video.querySelector('source')
    if (cinematic) {
        video.pause()
        if (video.hasAttribute('src') || source?.hasAttribute('src')) {
            video.removeAttribute('src')
            source?.removeAttribute('src')
            video.load()
        }
        main.classList.add('show')
    } else if (classicVideoSource && source) {
        if (source.getAttribute('src') !== classicVideoSource) {
            video.removeAttribute('src')
            source.src = classicVideoSource
            video.load()
        }
        if (customBackground) {
            video.pause()
            main.classList.add('show')
        } else if (welcomeWrapper.classList.contains('ok')) {
            video.play().catch(() => {})
        }
    }
}

applySettings()

const panicScreen = document.createElement('div')
panicScreen.setAttribute('aria-label', 'Blank screen')
panicScreen.setAttribute('role', 'dialog')
panicScreen.setAttribute('aria-modal', 'true')
panicScreen.tabIndex = -1
panicScreen.style.cssText = 'position:fixed!important;inset:0!important;z-index:2147483647!important;background:#fff!important;display:none!important;opacity:1!important;visibility:visible!important;'
document.body.append(panicScreen)
panicScreen.addEventListener('click', event => event.stopPropagation())
let panicActive = false
let panicMediaState = null
let focusBeforePanic = null
const normalPageTitle = document.title
let idleTimer

function activatePanic() {
    if (panicActive) return
    panicActive = true
    focusBeforePanic = document.activeElement
    panicMediaState = { music: !bgMusic.paused, video: !video.paused }
    document.title = 'about:blank'
    panicScreen.style.setProperty('display', 'block', 'important')
    bgMusic.pause()
    audio.pause()
    video.pause()
    document.querySelectorAll('audio, video').forEach(media => media.pause())
    panicScreen.focus()
}

function deactivatePanic() {
    if (!panicActive) return
    panicActive = false
    panicScreen.style.setProperty('display', 'none', 'important')
    document.title = normalPageTitle
    focusBeforePanic?.focus?.()
    if (panicMediaState?.music) bgMusic.play().catch(() => {})
    if (panicMediaState?.video) video.play().catch(() => {})
    panicMediaState = null
    resetIdleTimer()
}
//timer for idling
function resetIdleTimer() {
    clearTimeout(idleTimer)
    if (!panicActive) idleTimer = setTimeout(activatePanic, 2 * 60 * 1000)
}

resetIdleTimer()
;['pointerdown', 'pointermove', 'keydown', 'touchstart', 'scroll'].forEach(eventName => {
    document.addEventListener(eventName, resetIdleTimer, { passive: true })
})
document.addEventListener('contextmenu', event => event.preventDefault())
window.addEventListener('beforeunload', event => {
    event.preventDefault()
    event.returnValue = ''
})

document.addEventListener('keydown', event => {
    const isPanicShortcut = event.shiftKey && (event.code === 'Backquote' || event.key === '~') && !event.ctrlKey && !event.altKey && !event.metaKey
    if (isPanicShortcut && (settings.panicKey || panicActive)) {
        event.preventDefault()
        event.stopImmediatePropagation()
        if (event.repeat) return
        if (panicActive) deactivatePanic()
        else activatePanic()
    } else if (panicActive) {
        event.preventDefault()
        event.stopImmediatePropagation()
    }
}, true)

const USERS = [
    {
        person: 'V',
        pass: 'x01003829',
        nickname: 'Green Apple🌙🗝️',
    },

    {
        person: 'long',
        pass: 'loganisok',
        nickname: 'Ishmael ⚘',
    },

    {
        person: 'warren',
        pass: 'boomer',
        nickname: 'OU Meursalt',
    },

    {
        person: 'ava',
        pass: 'something',
        nickname: 'Ryoshu ⚘',
    },

    {
        person: 'kevin',
        pass: 'klevprime',
        nickname: 'Sinclair Prime',
    },
    {
        person: 'deronte',
        pass: 'sharkboy1',
        nickname: 'OSU Gregor',
    },

    {
        person: 'tavi',
        pass:   '2axles',
        nickname: 'Heathcliff C&H',
    },

    {
        person: 'Dhyana',
        pass:   '3axles',
        nickname: 'Catherine H&C',
    },

    {
        person: 'grant',
        pass:   'granted',
        nickname: 'Don Quixote',
    },

    {
        person: 'unreal',
        pass:   'personeating37',
        nickname: 'Roland from library of ruina',
    },
    {
        person: 'dmario',
        pass:   'lockedin',
        nickname: 'Mario',
    },
    {
        person: 'leirbag',
        pass:   'neztach',
        nickname: 'Gabriel',
    },
    {
        person: 'furrynando',
        pass:   'gd_boy',
        nickname: 'femboynando',
    },

    {
        person: 'clinton',
        pass:   'chessboy',
        nickname: 'clinton',
    },
    {
        person: 'sov',
        pass:   'trabajador',
        nickname: 'The Sovereign',
    },

    {
        person: 'kayden',
        pass:   'dallas',
        nickname: 'kayden',
    },
    
]

// buttons for main screen i guess???
const MENU_LINKS = [
    {
        title: 'Methods',
        description: 'methods of entertainments',
        opacity: 1,
        rotation: '-10deg',
    },
    {
        title: 'Settings',
        description: 'alter ur stuff',
        opacity: 0.8,
        rotation: '-5deg',
    },
    {
        title: 'Themes',
        description: 'Choose your startup snongs',
        opacity: 0.6,
        rotation: '-10deg',
    },
    {
        title: 'Login',
        description: 'Login to use the things',
        opacity: 1,
        rotation: '-5deg',
    },
    {
        title: 'Archives',
        description: 'My Archives',
        opacity: 0.8,
        rotation: '-10deg',
    },
    {
        title: 'Talk',
        description: 'Talk to others who uses WAVE',
        opacity: 0.6,
        rotation: '-5deg',
    },
    {
        title: 'Socials',
        description: 'View my socials',
        opacity: 1,
        rotation: '-10deg',
    },

    {
        title: 'Rules',
        description: 'rules cuz we dont know how to act bro',
        opacity: 0.8,
        rotation: '-5deg',
    },

    {
        title: 'Updates',
        description: 'View recent updates',
        opacity: 0.6,
        rotation: '-10deg',
    },
]       //almost done with all three tabs

// for every eight methods, make it so a thing pops up to switch pages like a ">" or "<" to go to the next page and show the other content
//slop list of games or something idk ill think about it later
const METHODS_LIST = [
     {
        title: 'SUBNAUTICA(TEST)',
        description: 'do NOT go to the aurora...',
        opacity: 1,
        rotation: '-3deg',
        fetcher: `${trivoURLlink}/files/subna2.html`,
    },
    {
        title: 'WATERWORKS',
        description: 'go civil',
        opacity: 1,
        rotation: '-3deg',
        fetcher: `${trivoURLlink}/files/water.html`,
    },
    {
        title: 'life',
        description: 'life.',
        opacity: 1,
        rotation: '-2deg',
        fetcher: `${trivoURLlink}/files/B.html`,
    }, //done
    {
        title: 'Web dasher',
        description: 'stupid larp geometry dash',
        opacity: 0.5,
        rotation: '-1deg',
        fetcher: `${trivoURLlink}/files/WD.html`,
    }, //done
    {
        title: 'Brotato',
        description: 'Game takes so long to complete so its pretty good 10/10',
        opacity: 1,
        rotation: '-5deg',
        fetcher: `${trivoURLlink}/files/BT.html`,
    }, //done
    {
        title: 'Retro bowl',
        description: 'RETROOO BOWL',
        opacity: 1,
        rotation: '-5deg',
        fetcher: `${trivoURLlink}/files/RB.html`,
    }, //done
    {
        title: 'Stardew valley',
        description: 'harvest, plant, water, sleep repeat.',
        opacity: 0.8,
        rotation: '-2deg',
        fetcher: `${trivoURLlink}/files/SV.html`,
    }, //done
    {
        title: 'majora mask',
        description: 'you met a terrible fate, havent you?',
        opacity: 0.6,
        rotation: '-3deg',
        fetcher: `${trivoURLlink}/files/MM.html`,
    }, //done
    {
        title: 'FNAF',
        description: 'fear the one who moves at night,..',
        opacity: 0.7,
        rotation: '2deg',
        fetcher: `${trivoURLlink}/files/FNA.html`,
    }, //done
     {
        title: 'TOTM',
        description: 'its the tomb. Of the mask.',
        opacity: 0.6,
        rotation: '-1deg',
        fetcher: `${trivoURLlink}/files/TOTM.html`,
    }, //done
     {
        title: 'Celeste',
        description: 'im the pragmatic side of you!!1 ',
        opacity: 0.65,
        rotation: '1deg',
        fetcher: `${trivoURLlink}/files/CSTE.html`,
    }, //done
     {
        title: 'Trees HATE you',
        description: 'I hate you',
        opacity: 0.6,
        rotation: '0deg',
        fetcher: `${trivoURLlink}/files/THY.html`,
    }, //done
    {
        title: 'Bad Piggies',
        description: 'i am bad',
        opacity: 0.6,
        rotation: '-1deg',
        fetcher: `${trivoURLlink}/files/BP.html`,
    }, //done
     {
        title: 'Lobotomy Corp',
        description: 'welcome, new manager',
        opacity: 0.5,
        rotation: '-2deg',
        fetcher: `${trivoURLlink}/files/LC.html`,
    }, //done
    {
        title: 'Mc',
        description: 'MULTIPLAYER, ENTER wss://mc.sealcentral.co',
        opacity: 0.5,
        rotation: '-2deg',
        fetcher: `${trivoURLlink}/files/mc.html`,
    },
    {
        title: 'Pac-Man',
        description: 'beyond evil ghosts attack yellow hungry boy',
        opacity: 0.5,
        rotation: '-2deg',
        fetcher: `${trivoURLlink}/files/Pm.html`,
    },
    {
        title: 'Super Star Car',
        description: 'ram into stuff and like win race o algo',
        opacity: 0.5,
        rotation: '3deg',
        fetcher: `${trivoURLlink}/files/SSC.html`,
    },
    {
        title: 'Age of Conflict',
        description: 'yes yes force the hate on all...',
        opacity: 0.5,
        rotation: '3deg',
        fetcher: `${trivoURLlink}/files/AOF_1.html`,
    },
    {
        title: 'How To Fish',
        description: 'yes yes punch the fish for cash',
        opacity: 0.65,
        rotation: '5deg',
        fetcher: `${trivoURLlink}/files/HTOF_1.html`,
    },
    {
        title: 'One Shot: World Edition',
        description: ' You only have one shot. ',
        opacity: 0.6,
        rotation: '5deg',
        fetcher: `${trivoURLlink}/files/OSWE_1.html`,
    },
    {
        title: 'A Dance of Fire and Ice.',
        description: 'this is the rhythm of the night',
        opacity: 0.8,
        rotation: '-2deg',
        fetcher: `${trivoURLlink}/files/ADO.html`,
    },
    {
        title: 'Moto X3M: Winter',
        description: 'merry christmas hohoho',
        opacity: 0.5,
        rotation: '1deg',
        fetcher: `${trivoURLlink}/files/X3M_W.html`,
    },
     {
        title: 'Moto X3M: 1',
        description: 'Backflip 1x! oh you exploded mihaha',
        opacity: 0.5,
        rotation: '-3deg',
        fetcher: `https://cdn.jsdelivr.net/gh/trivo191919/html@main/96-fix.html`,
    },
     {
        title: 'Moto X3M: 2',
        description: 'Backflip 2x! oh you exploded mihaha',
        opacity: 0.2,
        rotation: '4deg',
        fetcher: `https://cdn.jsdelivr.net/gh/trivo191919/html@main/97-fix2.html`,
    },
     {
        title: 'Moto X3M: 3',
        description: 'Backflip 3x! oh you exploded mihaha',
        opacity: 0.5,
        rotation: '2deg',
        fetcher: `https://cdn.jsdelivr.net/gh/trivo191919/html@main/98-fix2.html`,
    },
     {
        title: 'Moto X3M: Spooky',
        description: 'dirt bikes are scary',
        opacity: 0.5,
        rotation: '2deg',
        fetcher: `https://cdn.jsdelivr.net/gh/trivo191919/html@main/99-fix.html`,
    },
    {
        title: 'The Oregon Trail',
        description: 'stupid got sick lolololo',
        opacity: 0.7,
        rotation: '-3deg',
        fetcher: `${trivoURLlink}/files/oregon.html`,
    },
    {
        title: 'Basketball Random',
        description: 'bro i cant remove the startup ad smh',
        opacity: 0.7,
        rotation: '-3deg',
        fetcher: `${trivoURLlink}/files/Bask.html`,
    },
    {
        title: 'plant vs zombies legacy',
        description: 'skip to one minute i hate you',
        opacity: 0.7,
        rotation: '-3deg',
        fetcher: `https://cdn.jsdelivr.net/gh/trivo191919/html@main//842.html`,
    },
    {
        title: 'flying gorilla',
        description: 'flying gorilla',
        opacity: 0.7,
        rotation: '-1deg',
        fetcher: `https://cdn.jsdelivr.net/gh/trivo191919/html@main/763-fix.html`,
    },
    {
        title: 'Sandboxels',
        description: 'summon humans + nuclear fission = holy TCC',
        opacity: 0.9,
        rotation: '-3deg',
        fetcher: `https://cdn.jsdelivr.net/gh/trivo191919/html@main/309-fix.html`,
    },
    {
        title: 'fnf bside',
        description: 'sing a song or something',
        opacity: 0.7,
        rotation: '2deg',
        fetcher: `https://cdn.jsdelivr.net/gh/trivo191919/html@main/475-fix.html`,
    },
    {
        title: 'sans simulator',
        description: 'do you wanna have a bad tom',
        opacity: 0.5,
        rotation: '-5deg',
        fetcher: `https://cdn.jsdelivr.net/gh/trivo191919/html@main/472-fix2.html`,
    },
    {
        title: 'CELESTE PICO',
        description: 'chud slop version',
        opacity: 0.5,
        rotation: '-5deg',
        fetcher: `https://cdn.jsdelivr.net/gh/trivo191919/html@main/440-fix.html`,
    },
    {
        title: 'Poly Track',
        description: 'u cant beat urself haha',
        opacity: 0.5,
        rotation: '5deg',
        fetcher: `https://cdn.jsdelivr.net/gh/trivo191919/html@main/123-fix2.html`,
    },
    {
        title: 'Undertale',
        description: 'Fight. Fight. Fight. Fight.',
        opacity: 0.5,
        rotation: '5deg',
        fetcher: `${trivoURLlink}/files/UT.html`,
    },
    //done
    // https://cdn.jsdelivr.net/gh/ZeldaBanana/Earglercraft-Optimized@main/EaglerCraft%201.8.8
    // woohoo hey stop checking source code you absolute bum
]

//update log update here mihahaha
const ARCHIVE_PAGES = [
    {
        title: 'About Archived',
        paragraphs: ['This page is about me just writing down stuff that shouldnt be really so much but some may be longer than others. The page is designed so you know more about me and other projects through stories that i have created in sentences                                                                                        '],
     },
     {
        title: 'Journey',
        paragraphs: ['This project is coming together and i love how its going, really good progress as of now. I strive to make it better and high quality that fits the starting point. I dont know how i got this far into this mock project but im glad this had happened.'],
     },
     {
        title: 'Reasoning',
        paragraphs: ['Back in sixth grade, I used to wonder why sites worked and functioned, I used to play fortnite on XBOX cloud gaming back then in Taft. I was quite trouble that never gotten to really rise and i stayed low. That stopped when i was in eigth grade. I started sharing and sharing. I realized how hard sites were to keep hidden from the public. It started small then grew to the point people started asking if i was VV or method man.'],
    },
    {
        title: 'TAFT Middle School (4-7TH GRADE)',
        paragraphs: ['These were the days how i felt what its like to start a project. AI didnt exist back then so I learned manual coding and eventually got better at it, but not good enough. I eventually learned how but CSS was too hard, to make up for my lack of creativeness in UI designing, i resorted to a last thing. These years were the best years of my life but soon to learn whats the value of everything like that.'],
    },
    {
        title: 'Summit Middle School (8TH GRADE)',
        paragraphs: [''],
    },
]

const UPDATE_LOG = [
        { text: 'SONGS ADDED Styx Helix, Rendevous, and iron lotus. color theme customization feature, Feedback button at the bottom right, Font library. Wallpaper library. Fixed memory leaks. Idle for 3 minutes does something, Fix socials tab from not showing anything, Reconfirm closing before actually closing tabUpdate WAVE//TALK to have a transparent background. feature to send images and reply to texts, shows what time a message was sent', color: '#a8e6cf' },
        { text: 'Version 4.9, reworked settings, tried to add a queue system for quicker loading if your using the classic wave style, now pressing SHIFT + ` makes the screen appear blank. The revelation starts', color: '#a8e6cf' },
    { text: 'Version 4.8, reworked Talk UI with a public UI, added dms, made local option for debugging, settings made, ', color: '#ffb6d9' },
    { text: 'Version 4.7, fixed a fatal bug ', color: '#d7b6ff' },
    { text: 'Version 4.6, Talk refined, reforemd the theme channel, added like 2 more people cuz yes.', color: '#ffb6d9' },
    { text: 'Version 4.5, The Security and Talk update, self explainatory', color: '#a8e6cf' },
    { text: 'Version 4.4, added two games, bug fixed', color: '#d7b6ff' },
        { text: 'Version 4.3, Added five games and added page function for Methods, fixed no bugs', color: '#d7b6ff' },
    { text: 'Version 4.2, Fixed some UI stuff, Made ARCHIVED work, added three games and new fullscreen update, working on setting now. ', color: '#ffb6d9' },
    { text: 'Version 4.1, the updated Methods list to contain better ui.', color: '#a8e6cf' },
    { text: 'Version 4.0, working on settings and auto login, added some stuff, changed methods and made them change the background', color: '#ffe29a' },
    { text: 'Version 3.9, changed the themes and made some songs play on startup, working on settings and the n i do stuff i guess', color: '#a8e6cf' },
    { text: 'Version 3.8, changed it so you can use both "esc" and "shift" for exiting a page', color: '#ffb6d9' },
    { text: 'Version 3.7, fixed Themes, starting to work on methods, fixed bug where the music disc orbits around the red part, made startup panel supporting both CDNs', color: '#a8e6cf' },
    { text: 'Version 3.6, Changed keybind to exit tab from "Escape" to "Shift"', color: '#ffe29a' },
    //color loop
    { text: 'Version 3.5, added dependency check, I miss summit dude', color: '#a8e6cf' },
    { text: 'Version 3.4, accessible at school for you guys', color: '#d7b6ff' },
    { text: 'Version 3.3, added 4 songs', color: '#ffb6d9' },
    { text: 'Version 3.2 Fixed the login page', color: '#a8e6cf' },
    { text: 'Version 3.1, started on the site, made by van and only van else its another van', color: '#ffe29a' },
]

let currentList = 'main'
let currentMusicIndex = 0
let initiated = false
let isLoggedIn = false
let isAnnounceAdmin = false
let openMethodsAfterLogin = false

bgMusic.volume = 1

body.addEventListener('click', () => {
    startViz() // visualizer needs a user click before the browser lets it touch audio

    if (settings.uiStyle !== 'merged' && !videoWrapper.classList.contains('custom-background')) video.play().catch(() => {})

    welcomeWrapper.classList.add('ok')
    setTimeout(() => {
        bgMusic.currentTime = 0.5
        if (!panicActive) bgMusic.play().catch(() => {})
    }, 500)

}, { once: true })
//super duper necessary
bgMusic.addEventListener('ended', () => bgMusic.play())

function renderMenu(list, listName) {
    currentList = listName
    menu.classList.toggle('methods-menu', listName === 'methods')
    menu.classList.toggle('music-menu', listName === 'music')

    const pageCount = Math.ceil(list.length / METHODS_PER_PAGE)
    const visibleList = listName === 'methods'
        ? list.slice(currentMethodsPage * METHODS_PER_PAGE, (currentMethodsPage + 1) * METHODS_PER_PAGE)
        : list

    menu.innerHTML = visibleList.map((item, index) => {
        const isSelected = listName === 'music' ? index === currentMusicIndex : index === 0
        const rotation = listName === 'music' ? '' : `transform: rotate(${item.rotation});`
        const angle = visibleList.length > 1 ? 135 + (90 * index / (visibleList.length - 1)) : 180
        const musicPosition = listName === 'music'
            ? `--music-x: ${76 + 39 * Math.cos(angle * Math.PI / 180)}%; --music-y: ${50 + 43 * Math.sin(angle * Math.PI / 180)}%;`
            : ''
        return `
        <li style="${rotation} ${musicPosition} opacity: ${item.opacity};"
            class="${isSelected ? 'selected' : ''}"
            data-description="${item.description}">${item.title}</li>
    `
    }).join('')
    menu.querySelectorAll('li').forEach((item, index) => {
        if (!settings.reducedMotion) {
            item.animate(
                [{ opacity: 0 }, { opacity: visibleList[index].opacity }],
                { duration: 450, delay: index * 130, easing: 'ease-out', fill: 'both' }
            )
        }
    })

    let pagination = menuWrapper.querySelector('.methods-pagination')
    if (!pagination) {
        pagination = document.createElement('div')
        pagination.className = 'methods-pagination'
        menuWrapper.append(pagination)
    }
    pagination.hidden = listName !== 'methods' || pageCount <= 1
    if (listName === 'methods' && pageCount > 1) {
        pagination.replaceChildren()

        const previous = document.createElement('button')
        previous.type = 'button'
        previous.textContent = '<'
        previous.setAttribute('aria-label', 'Previous methods page')
        previous.disabled = currentMethodsPage === 0
        previous.addEventListener('click', () => {
            currentMethodsPage--
            renderMenu(list, listName)
        })

        const indicator = document.createElement('span')
        indicator.textContent = `Page ${currentMethodsPage + 1} of ${pageCount}`
        indicator.setAttribute('aria-live', 'polite')

        const next = document.createElement('button')
        next.type = 'button'
        next.textContent = '>'
        next.setAttribute('aria-label', 'Next methods page')
        next.disabled = currentMethodsPage === pageCount - 1
        next.addEventListener('click', () => {
            currentMethodsPage++
            renderMenu(list, listName)
        })

        pagination.append(previous, indicator, next)
    }

    const selectedIndex = listName === 'music' ? currentMusicIndex : 0
    itemDescription.textContent = visibleList[selectedIndex]?.description || ''
}

function insertListItens() {
    renderMenu(MENU_LINKS, 'main');
}


const SOCIAL_LINKS = ["goldendarkness1312@gmail.com","vohdidoo@gmail", "DISCOR-D: itmissmyfriendstrivo, or trivo37"]
const SITE_RULES = [
    'Follow TOS',
    'Respect other people in Talk; do not harass, spam, or disclose private information.',
    'Do not distribute or copy the site without the creator’s permission and credit.',
    'Choose an appropriate time and place to use the site.',
    'Do not reveal anyones real name.',
    'Swearing is allowed if it isnt directed at a user.',
    'Do not attempt to deobfuscate any code.',
]

function showInfo(kind) {
    const social = kind === 'socials'
    infoTitle.textContent = social ? 'Socials & contact' : 'Rules'
    infoContent.replaceChildren()
    if (social) {
        if (!SOCIAL_LINKS.length) {
            const message = document.createElement('p')
            message.textContent = 'No contact links have been added yet.'
            infoContent.append(message)
        } else {
            const list = document.createElement('ul')
            SOCIAL_LINKS.forEach(entry => {
                // entries can be plain strings or { label, url } objects
                const label = typeof entry === 'string' ? entry : entry.label
                let url = typeof entry === 'string' ? '' : entry.url
                if (!url && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(label)) url = `mailto:${label}`
                const item = document.createElement('li')
                if (url) {
                    const link = document.createElement('a')
                    link.textContent = label
                    link.href = url
                    link.target = '_blank'
                    link.rel = 'noopener noreferrer'
                    item.append(link)
                } else {
                    item.textContent = label
                }
                list.append(item)
            })
            infoContent.append(list)
        }
    } else {
        const list = document.createElement('ol')
        SITE_RULES.forEach(rule => {
            const item = document.createElement('li')
            item.textContent = rule
            list.append(item)
        })
        infoContent.append(list)
    }
    menu.hidden = true
    infoOverlay.hidden = false
    currentList = kind
    document.querySelector('#info-close').focus()
}

function closeInfo() {
    infoOverlay.hidden = true
    menu.hidden = false
    renderMenu(MENU_LINKS, 'main')
}

function showUpdates() {
    updatesLog.replaceChildren(...UPDATE_LOG.map(entry => {
        const line = document.createElement('p')
        line.textContent = entry.text
        line.style.color = entry.color
        return line
    }))
    menu.hidden = true
    updatesOverlay.hidden = false
    currentList = 'updates'
    requestAnimationFrame(() => updatesOverlay.classList.add('visible'))
}

function closeUpdates() {
    updatesOverlay.classList.remove('visible')
    currentList = 'closing-updates'
    setTimeout(() => {
        updatesOverlay.hidden = true
        menu.hidden = false
        renderMenu(MENU_LINKS, 'main')
    }, 250)
}

function selectArchivePage(index) {
    const page = ARCHIVE_PAGES[index]
    if (!page) return

    archivesSidebar.querySelectorAll('.archives-tab').forEach((tab, tabIndex) => {
        if (tabIndex === index) tab.setAttribute('aria-current', 'page')
        else tab.removeAttribute('aria-current')
    })

    archivesPage.replaceChildren()
    const heading = document.createElement('h3')
    heading.textContent = page.title
    archivesPage.append(heading)
    page.paragraphs.forEach(text => {
        const paragraph = document.createElement('p')
        paragraph.textContent = text
        archivesPage.append(paragraph)
    })
}

function showArchives() {
    archivesSidebar.replaceChildren()
    ARCHIVE_PAGES.forEach((page, index) => {
        const tab = document.createElement('button')
        tab.type = 'button'
        tab.className = 'archives-tab'
        tab.textContent = page.title
        tab.addEventListener('click', () => selectArchivePage(index))
        archivesSidebar.append(tab)
    })
    selectArchivePage(0)
    menu.hidden = true
    archivesOverlay.hidden = false
    currentList = 'archives'
}

function closeArchives() {
    archivesOverlay.hidden = true
    menu.hidden = false
    renderMenu(MENU_LINKS, 'main')
}

let currentSettingsCategory = 0
function showSettingsCategory(index) {
    currentSettingsCategory = index
    const category = SETTING_CATEGORIES[index]
    settingsSidebar.replaceChildren(...SETTING_CATEGORIES.map((item, itemIndex) => {
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'settings-category'
        button.textContent = item.title
        if (itemIndex === index) button.setAttribute('aria-current', 'page')
        button.addEventListener('click', () => showSettingsCategory(itemIndex))
        return button
    }))

    settingsOptions.replaceChildren()
    const heading = document.createElement('h3')
    heading.textContent = category.title
    settingsOptions.append(heading)

    category.settings.forEach(setting => {
        const row = document.createElement('div')
        row.className = 'settings-row'
        const copy = document.createElement('div')
        const label = document.createElement('strong')
        label.textContent = setting.label
        const description = document.createElement('p')
        description.textContent = setting.description
        copy.append(label, description)

        let control
        if (setting.type === 'textarea') {
            row.classList.add('settings-row-textarea')
            control = document.createElement('textarea')
            control.rows = 10
            control.maxLength = 20000
            control.value = settings[setting.key] || ''
            control.spellcheck = false
            control.className = 'settings-custom-css'
        } else if (setting.type === 'url') {
            control = document.createElement('input')
            control.type = 'url'
            control.placeholder = 'https://example.com/image.jpg'
            control.value = settings[setting.key] || ''
            control.className = 'settings-url'
        } else if (setting.type === 'checkbox') {
            control = document.createElement('input')
            control.type = 'checkbox'
            control.checked = Boolean(settings[setting.key])
        } else if (setting.type === 'button') {
            control = document.createElement('button')
            control.type = 'button'
            control.className = 'settings-reset-advanced'
            control.textContent = setting.buttonLabel
            control.addEventListener('click', setting.action)
        } else if (setting.type === 'select') {
            control = document.createElement('select')
            setting.options.forEach(([value, text]) => {
                const option = document.createElement('option')
                option.value = value
                option.textContent = text
                control.append(option)
            })
            control.value = settings[setting.key]
        } else {
            control = document.createElement('input')
            control.type = 'range'
            control.min = setting.min
            control.max = setting.max
            control.value = settings[setting.key]
            const valueLabel = document.createElement('span')
            valueLabel.className = 'settings-value'
            valueLabel.textContent = `${control.value}${setting.suffix || ''}`
            control.addEventListener('input', () => {
                valueLabel.textContent = `${control.value}${setting.suffix || ''}`
            })
            row.append(copy, control, valueLabel)
        }

        control.setAttribute('aria-label', setting.label)
        if (setting.type !== 'range') row.append(copy, control)
        const update = () => {
            if (setting.type === 'url' && control.value.trim()) {
                try {
                    const url = new URL(control.value.trim())
                    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Invalid protocol')
                    control.setCustomValidity('')
                } catch {
                    control.setCustomValidity('Enter a valid HTTP or HTTPS image URL.')
                    control.reportValidity()
                    return
                }
            } else if (setting.type === 'url') {
                control.setCustomValidity('')
            }
            settings[setting.key] = setting.type === 'checkbox'
                ? control.checked
                : setting.type === 'range' ? Number(control.value) : control.value
            saveSettings()
            applySettings()
            applySubtitleLayout()
        }
        control.addEventListener(setting.type === 'range' || setting.type === 'textarea' ? 'input' : 'change', update)
        settingsOptions.append(row)
    })

    const resets = {
        Appearance: { label: 'Reset theme', values: { theme: DEFAULT_SETTINGS.theme, uiStyle: DEFAULT_SETTINGS.uiStyle, accentColor: DEFAULT_SETTINGS.accentColor } },
        Background: { label: 'Reset background', values: { background: DEFAULT_SETTINGS.background, backgroundUrl: DEFAULT_SETTINGS.backgroundUrl, videoOpacity: DEFAULT_SETTINGS.videoOpacity } },
        Subtitles: { label: 'Reset subtitle position', values: { subtitleX: null, subtitleY: null, subtitleW: DEFAULT_SETTINGS.subtitleW } },
        Advanced: { label: 'Reset advanced settings', values: ADVANCED_STYLE_DEFAULTS },
    }
    const reset = resets[category.title]
    if (reset) {
        const resetButton = document.createElement('button')
        resetButton.type = 'button'
        resetButton.className = 'settings-reset-advanced'
        resetButton.textContent = reset.label
        resetButton.addEventListener('click', () => {
            Object.assign(settings, reset.values)
            saveSettings()
            applySettings()
            applySubtitleLayout()
            showSettingsCategory(currentSettingsCategory)
        })
        settingsOptions.append(resetButton)
    }
}

function openSettings() {
    menu.hidden = true
    settingsOverlay.hidden = false
    currentList = 'settings'
    showSettingsCategory(currentSettingsCategory)
}

function closeSettings() {
    settingsOverlay.hidden = true
    menu.hidden = false
    renderMenu(MENU_LINKS, 'main')
}

function closeTalk() {
    talkPanel.hidden = true
    menu.hidden = false
    renderMenu(MENU_LINKS, 'main')
}

function openSelectedMenuItem() {
    const selected = menu.querySelector('li.selected')
    if (!selected) return

    const title = selected.textContent.trim()
    if (currentList === 'main' && title === 'Methods') {
        if (!isLoggedIn) {
            openMethodsAfterLogin = true
            loginForm.reset()
            loginMessage.textContent = 'dude login first'
            loginPanel.hidden = false
            loginUser.focus()
            return
        }
        renderMenu(METHODS_LIST, 'methods')
        return
    }

    if (currentList === 'main' && title === 'Themes') {
        renderMenu(MUSIC_OPTIONS, 'music')
        return
    }

    if (currentList === 'main' && title === 'Settings') {
        openSettings()
        return
    }

    if (currentList === 'main' && title === 'Talk') {
        requestTalkNotificationPermission()
        menu.hidden = true
        talkPanel.hidden = false
        currentList = 'talk'
        showTalkConversation()
        initializeChat()
        talkInput.focus()
        return
    }

    if (currentList === 'main' && title === 'Updates') {
        showUpdates()
        return
    }

    if (currentList === 'main' && title === 'Archives') {
        showArchives()
        return
    }

    if (currentList === 'main' && (title === 'Socials' || title === 'Rules')) {
        showInfo(title.toLowerCase())
        return
    }

    if (currentList === 'methods') {
        const method = METHODS_LIST.find(item => item.title === title)
        if (!method) return

        const methodTab = window.open('', '_blank')
        if (!methodTab) {
            itemDescription.textContent = 'Allow pop-ups to open this'
            return
        }

        methodTab.document.write('<!DOCTYPE html><title>New Tab</title><p>NOT LOADING...</p>')
        fetch(method.fetcher)
            .then(response => {
                if (!response.ok) throw new Error(`HTTP ${response.status}`)
                return response.text()
            })
            .then(html => {
                methodTab.document.open()
                methodTab.document.write(html)
                methodTab.document.close()
            })
            .catch(() => {
                methodTab.document.open()
                methodTab.document.write('<!DOCTYPE html><title>error the fault lies within you</title>')
                methodTab.document.close()
            })
        return
    }

    if (currentList === 'music') {
        const musicIndex = MUSIC_OPTIONS.findIndex(track => track.title === title)
        if (musicIndex !== -1) {
            currentMusicIndex = musicIndex
            bgMusic.src = MUSIC_OPTIONS[musicIndex].url
            loadLyrics(MUSIC_OPTIONS[musicIndex]) // fetch subtitles for the new track, if it has an lrc
            bgMusic.load()
            bgMusic.play()
            itemDescription.textContent = `Now playing: ${MUSIC_OPTIONS[musicIndex].title}`
        }
        return
    }

    if (currentList !== 'main' || title !== 'Login') return

    openMethodsAfterLogin = false
    loginMessage.textContent = ''
    loginForm.reset()
    loginPanel.hidden = false
    loginUser.focus()
}

function finishLogin(user, showStatus = true) {
    isLoggedIn = true
    isAnnounceAdmin = user.person === 'V'
    announceOpen.hidden = !isAnnounceAdmin
    person = user.nickname
    if (settings.rememberLogin) {
        try { localStorage.setItem('wave-saved-user', user.person) } catch {}
    } else {
        try { localStorage.removeItem('wave-saved-user') } catch {}
    }
    if (chatDatabase && chatUser) {
        chatDatabase.ref(`talk/presence/${chatUser.uid}`).update({ name: person }).catch(() => {})
    }
    access.textContent = 'Rank: 9'
    userLabel.textContent = `NAME: ${user.nickname}`
    loginMessage.textContent = showStatus ? `get, ${user.nickname}` : ''
    loginPanel.hidden = true
    if (showStatus && openMethodsAfterLogin) {
        openMethodsAfterLogin = false
        renderMenu(METHODS_LIST, 'methods')
    }
}

function applyDevConsoleBypass() {
    if (!hasUidBypass()) return
    siteAccessApproved = true
    clearTimeout(uidRequestRetryTimer)
    uidRequestRetryTimer = null
    accessRetry.hidden = true
    accessSubmit.hidden = true
    syncAccessGate()
    const username = window.WAVE_DEV.autoLogin
    const user = USERS.find(account => account.person === username)
    if (user) finishLogin(user)
}

window.addEventListener('wave-dev-command', applyDevConsoleBypass)

function restoreSavedLogin() {
    let savedPerson = ''
    try { savedPerson = localStorage.getItem('wave-saved-user') || '' } catch {}
    if (!settings.rememberLogin) {
        try { localStorage.removeItem('wave-saved-user') } catch {}
        return
    }
    if (!savedPerson) return
    const user = USERS.find(account => account.person === savedPerson)
    if (user) finishLogin(user, false)
    else {
        try { localStorage.removeItem('wave-saved-user') } catch {}
    }
}

function initMenuLinkOver() {
    document.querySelector('#settings-close').addEventListener('click', closeSettings)
    document.querySelector('#info-close').addEventListener('click', closeInfo)
    document.querySelector('#talk-close').addEventListener('click', closeTalk)
    document.querySelector('#talk-public-channel').addEventListener('click', () => showTalkConversation())
    talkNotificationToggle.addEventListener('click', () => {
        talkNotificationsEnabled = !talkNotificationsEnabled
        try {
            localStorage.setItem('wave-talk-notifications-disabled', String(!talkNotificationsEnabled))
        } catch {}
        updateTalkNotificationToggle()
        if (talkNotificationsEnabled) requestTalkNotificationPermission()
    })

    announceOpen.addEventListener('click', () => {
        announceForm.hidden = false
        announceInput.focus()
    })
    document.querySelector('#announce-cancel').addEventListener('click', () => {
        announceForm.hidden = true
        announceStatus.textContent = ''
    })
    announceForm.addEventListener('submit', async event => {
        event.preventDefault()
        if (!isAnnounceAdmin) return

        const text = announceInput.value.trim()
        if (!text) {
            announceStatus.textContent = 'Write an announcement'
            return
        }

        announceStatus.textContent = 'Publishing…'
        try {
            const database = await getFirebaseDatabase()
            await database.ref('announcements/current').set({
                text,
                createdAt: firebase.database.ServerValue.TIMESTAMP,
                expiresAt: Date.now() + 3 * 24 * 60 * 60 * 1000,
            })
            announceInput.value = ''
            announceForm.hidden = true
            announceStatus.textContent = 'Announcement published for 3 days.'
        } catch (error) {
            announceStatus.textContent = `Could not publish: ${error.message}`
        }
    })

    talkForm.addEventListener('submit', async event => {
        event.preventDefault()
        const text = talkInput.value.trim()
        const file = talkImageInput.files?.[0]
        if (!text && !file) return
        if (!chatUser || !chatDatabase) {
            talkStatus.textContent = 'Chat is still connecting. Try again in a moment.'
            return
        }

        talkStatus.textContent = 'Sending…'
        try {
            let image = ''
            if (file) {
                if (!file.type.startsWith('image/') || file.size > 1_500_000) {
                    talkStatus.textContent = 'Choose an image up to 1.5 MB.'
                    return
                }
                image = await new Promise((resolve, reject) => {
                    const reader = new FileReader()
                    reader.onload = () => resolve(reader.result)
                    reader.onerror = () => reject(new Error('Could not read image file.'))
                    reader.readAsDataURL(file)
                })
            }
            const message = {
                uid: chatUser.uid,
                name: person,
                text,
                ...(image ? { image } : {}),
                ...(pendingTalkReply ? { reply: pendingTalkReply } : {}),
                createdAt: firebase.database.ServerValue.TIMESTAMP,
            }
            if (activeDM) {
                const recipient = activeDM
                await chatDatabase.ref(`talk/dms/${recipient.uid}`).push(message)
                storeDMMessage(recipient.uid, {
                    ...message,
                    createdAt: Date.now(),
                    own: true,
                })
            } else {
                await chatDatabase.ref('talk/messages').push(message)
            }
            talkInput.value = ''
            talkImageInput.value = ''
            pendingTalkReply = null
            talkReplying.hidden = true
            talkMessages.scrollTop = talkMessages.scrollHeight
            talkStatus.textContent = 'Connected'
        } catch (error) {
            talkStatus.textContent = `Could not send: ${error.message}`
        }
    })

    document.addEventListener('keydown', (e) => {
        if (!siteAccessApproved) return
        if (!document.querySelector('#dev-console')?.hidden) return
        if (e.target.closest('input, textarea, select, [contenteditable]')) return
        if (e.key === 'Escape' && !loginPanel.hidden) {
            loginPanel.hidden = true
            openMethodsAfterLogin = false
            return
        }

        if (e.key === 'Escape' && currentList !== 'main') {
            if (currentList === 'archives') closeArchives()
            else if (currentList === 'socials' || currentList === 'rules') closeInfo()
            else if (currentList === 'talk') closeTalk()
            else if (currentList === 'settings') closeSettings()
            else if (currentList === 'updates' || currentList === 'closing-updates') closeUpdates()
            else {
                renderMenu(MENU_LINKS, 'main')
                currentList = 'main'
            }
            return
        }
        /*
        if (e.key === 'Escape' && (currentList === 'methods' || currentList === 'music')) {
            renderMenu(MENU_LINKS, 'main')
            return
        }
        ts vaulted so we dont keep this unless i need the function lol
*/


        if (['updates', 'archives', 'talk', 'settings', 'socials', 'rules'].includes(currentList)) return

        const verticalKey = e.key === 'ArrowUp' || e.key === 'ArrowDown'
        if (!loginPanel.hidden || !verticalKey) return

        e.preventDefault()

        const items = [...menu.querySelectorAll('li')]
        const selectedIndex = items.findIndex(item => item.classList.contains('selected'))
        const forward = e.key === 'ArrowDown' || e.key === 'ArrowRight'
        const direction = forward ? 1 : -1
        const nextIndex = (selectedIndex + direction + items.length) % items.length

        items.forEach(item => item.classList.remove('selected'))
        items[nextIndex].classList.add('selected')
        itemDescription.textContent = items[nextIndex].dataset.description || ''

        if (settings.soundEffects) {
            audio.pause()
            audio.currentTime = 0
            audio.play().catch(() => {})
        }
    })

    document.addEventListener('keydown', (e) => {
        if (!siteAccessApproved) return
        if (!document.querySelector('#dev-console')?.hidden) return
        if (e.target.closest('input, textarea, select, [contenteditable]')) return
        if (['archives', 'talk', 'updates', 'settings', 'socials', 'rules'].includes(currentList)) return
        if (loginPanel.hidden && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault()
            openSelectedMenuItem()
        }
    })

     document.querySelector('#login-cancel').addEventListener('click', () => {
        loginPanel.hidden = true
        openMethodsAfterLogin = false
    })

    loginForm.addEventListener('submit', (e) => {
        e.preventDefault()
        const username = loginUser.value.trim().toLowerCase()
        const password = loginPass.value
        const user = USERS.find(account =>
            account.person.toLowerCase() === username && account.pass === password
        )

        if (!user) {
            loginMessage.textContent = 'your a bad cackie'
            loginPass.select()
            return
        }

        finishLogin(user)
    })
}


video.addEventListener('timeupdate', () => {
    if (settings.uiStyle === 'merged' || video.currentTime < 1.60 || initiated) {
        return
    }

    initiated = true

    body.classList.add('background')
    main.classList.add('show')
})

video.addEventListener('ended', () => {
    if (settings.uiStyle === 'merged') return
    video.loop = true
    video.src = `${videoAssetBase}/videos/bg-video-2.mp4`
    video.load()
    video.play().catch(() => {})
})
const siteClock = document.querySelector('#site-clock')
const batteryLabel = document.querySelector('#battery-label')
const batteryBar = document.querySelector('.battery-bar')
const batteryFill = document.querySelector('#battery-fill')
const gpuLabel = document.querySelector('#gpu-label')
const gpuBar = document.querySelector('.gpu-bar')
const gpuFill = document.querySelector('#gpu-fill')

function updateGpuStatus() {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl')
    if (!gl) {
        gpuLabel.textContent = 'GPU acceleration: unavailable'
        gpuFill.style.width = '0%'
        gpuBar.setAttribute('aria-valuenow', '0')
        return
    }

    let renderer = 'WebGL available'
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info')
    if (debugInfo) renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || renderer
    gpuLabel.textContent = 'GPU acceleration: available'
    gpuLabel.title = renderer
    gpuFill.style.width = '100%'
    gpuBar.setAttribute('aria-valuenow', '100')
    gl.getExtension('WEBGL_lose_context')?.loseContext()
}

updateGpuStatus()

function updateClock() {
    const shiftedNow = new Date(Date.now() + 2 * 60 * 60 * 1000)
    siteClock.textContent = shiftedNow.toLocaleTimeString()

    const nextTarget = new Date(shiftedNow)
    nextTarget.setHours(15, 15, 0, 0)
    if (nextTarget <= shiftedNow) nextTarget.setDate(nextTarget.getDate() + 1)
    const minutesLeft = Math.ceil((nextTarget - shiftedNow) / 60000)
    document.querySelector('#clock-countdown').textContent = `3:15 in ${minutesLeft} min`
}

updateClock()
setInterval(updateClock, 1000)

if (navigator.getBattery) {
    navigator.getBattery().then(battery => {
        function updateBattery() {
            const level = Math.round(battery.level * 100)
            batteryLabel.textContent = `Battery: ${level}%${battery.charging ? ' (charging)' : ''}`
            batteryFill.style.width = `${level}%`
            batteryBar.setAttribute('aria-valuenow', level)
        }

        updateBattery()
        battery.addEventListener('levelchange', updateBattery)
        battery.addEventListener('chargingchange', updateBattery)
    }).catch(() => {
        batteryLabel.textContent = 'Battery: unavailable'
    })
} else {
    batteryLabel.textContent = 'Battery: unavailable'
}



const VIZ_W = 240
const VIZ_H = 64
const SUBTITLE_OFFSET = 0 // seconds; raise it (e.g. 0.3) if captions show up late
const SUBTITLE_PLACEHOLDER = 'Subtitles appear here. Drag to move, drag the corner to resize.'

const vizStyle = document.createElement('style')
vizStyle.textContent = `
#viz { position: fixed; right: 16px; bottom: 10px; width: ${VIZ_W}px; height: ${VIZ_H}px; z-index: 1; pointer-events: none; opacity: .75; }
#subtitle { position: fixed; left: 50%; bottom: 150px; transform: translateX(-50%); z-index: 3; box-sizing: border-box; width: 520px; padding: 6px 14px; text-align: center; color: #fff; font: bold 20px Arial, Helvetica, sans-serif; overflow-wrap: anywhere; text-shadow: 1px 2px #000; background: #000a; pointer-events: none; }
#subtitle.hidden { display: none; }
#subtitle.editing { pointer-events: auto; cursor: move; touch-action: none; user-select: none; outline: 2px dashed #fff; }
#subtitle-handle, #subtitle-done { display: none; }
#subtitle.editing #subtitle-handle { display: block; position: absolute; right: -6px; bottom: -6px; width: 20px; height: 20px; background: #fff; border: 2px solid #000; cursor: nwse-resize; touch-action: none; }
#subtitle.editing #subtitle-done { display: block; position: absolute; right: 4px; top: 4px; padding: 2px 8px; color: #000; background: #fff; border: 2px solid #000; font: bold 12px Arial, Helvetica, sans-serif; text-shadow: none; cursor: pointer; }
`
document.head.append(vizStyle)

const viz = document.createElement('canvas')
viz.id = 'viz'
viz.width = VIZ_W
viz.height = VIZ_H
const vizCtx = viz.getContext('2d')

const subtitle = document.createElement('div')
subtitle.id = 'subtitle'
subtitle.classList.add('hidden')
const subtitleText = document.createElement('span')
const subtitleDone = document.createElement('button')
subtitleDone.id = 'subtitle-done'
subtitleDone.type = 'button'
subtitleDone.textContent = 'Done'
const subtitleHandle = document.createElement('div')
subtitleHandle.id = 'subtitle-handle'
subtitle.append(subtitleText, subtitleDone, subtitleHandle)
document.body.append(viz, subtitle)

let audioCtx
let analyser
let freqData

function startViz() {
    try {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)()
            analyser = audioCtx.createAnalyser()
            analyser.fftSize = 128
            analyser.smoothingTimeConstant = 0.8
            // an <audio> element can only be wired up once, so this stays for the whole session
            audioCtx.createMediaElementSource(bgMusic).connect(analyser)
            analyser.connect(audioCtx.destination)
            freqData = new Uint8Array(analyser.frequencyBinCount)
            drawViz()
        }
        audioCtx.resume()
    } catch (error) {
        console.warn('Visualizer unavailable:', error)
    }
}

function drawViz() {
    requestAnimationFrame(drawViz)
    vizCtx.clearRect(0, 0, VIZ_W, VIZ_H)
    if (panicActive || settings.reducedMotion || bgMusic.paused) return

    analyser.getByteFrequencyData(freqData)
    const bars = 32
    const barWidth = VIZ_W / bars
    vizCtx.fillStyle = settings.accentColor
    for (let i = 0; i < bars; i++) {
        const barHeight = (freqData[i] / 255) * VIZ_H
        vizCtx.fillRect(i * barWidth, VIZ_H - barHeight, barWidth - 2, barHeight)
    }
}

// --- subtitles: loading ---
function parseLRC(text) {
    const out = []
    for (const raw of text.split(/\r?\n/)) {
        const m = raw.match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/)
        if (!m) continue // skips [ar:] [ti:] header lines and blanks
        out.push({
            t: Number(m[1]) * 60 + parseFloat(m[2]),
            // drops English translation notes like "(means mighty)" but keeps "(威武)"
            text: m[3].replace(/\s*\([^)]*[A-Za-z?][^)]*\)/g, '').trim(),
        })
    }
    return out.sort((a, b) => a.t - b.t)
}

async function loadLyrics(track) {
    if (!track || !track.lrc || track.lyrics) return
    try {
        const response = await fetch(track.lrc)
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        track.lyrics = parseLRC(await response.text())
    } catch (error) {
        console.warn('Could not load lyrics:', error)
        track.lyrics = []
    }
}

// --- subtitles: showing ---
let subtitleEditing = false

function updateSubtitle() {
    let text = ''
    if (settings.showSubtitles && !panicActive && !bgMusic.paused) {
        const lines = MUSIC_OPTIONS[currentMusicIndex]?.lyrics || []
        const now = bgMusic.currentTime + SUBTITLE_OFFSET
        for (const line of lines) {
            if (line.t <= now) text = line.text
            else break
        }
    }
    if (!text && subtitleEditing) text = SUBTITLE_PLACEHOLDER
    if (subtitleText.textContent !== text) subtitleText.textContent = text
    subtitle.classList.toggle('hidden', !text)
}
setInterval(updateSubtitle, 100)

// --- subtitles: position + size (saved in settings) ---
function applySubtitleLayout() {
    const width = Math.max(160, Math.min(Number(settings.subtitleW) || 520, window.innerWidth - 16))
    subtitle.style.width = `${width}px`
    subtitle.style.fontSize = `${Math.max(11, Math.round(width / 26))}px` // bigger box = bigger text

    if (Number.isFinite(settings.subtitleX) && Number.isFinite(settings.subtitleY)) {
        // keep it on screen even if the window got smaller since it was saved
        const left = Math.min(Math.max(0, settings.subtitleX * window.innerWidth), window.innerWidth - width)
        const top = Math.min(Math.max(0, settings.subtitleY * window.innerHeight), window.innerHeight - 40)
        Object.assign(subtitle.style, { left: `${left}px`, top: `${top}px`, bottom: 'auto', transform: 'none' })
    } else {
        Object.assign(subtitle.style, { left: '50%', top: 'auto', bottom: '150px', transform: 'translateX(-50%)' })
    }
}

function startSubtitleEdit() {
    subtitleEditing = true
    subtitle.classList.add('editing')
    closeSettings() // the settings panel covers the screen, so close it to reach the box
    updateSubtitle()
}

function stopSubtitleEdit() {
    subtitleEditing = false
    subtitle.classList.remove('editing')
    saveSettings()
    updateSubtitle()
}

let subtitleDrag = null

subtitle.addEventListener('pointerdown', event => {
    if (!subtitleEditing || event.target === subtitleDone) return
    event.preventDefault()
    // lock in the current spot so dragging works from the default (centered) position too
    const rect = subtitle.getBoundingClientRect()
    settings.subtitleX = rect.left / window.innerWidth
    settings.subtitleY = rect.top / window.innerHeight
    settings.subtitleW = rect.width
    applySubtitleLayout()
    subtitleDrag = {
        mode: event.target === subtitleHandle ? 'resize' : 'move',
        x: event.clientX,
        y: event.clientY,
        left: rect.left,
        top: rect.top,
        width: rect.width,
    }
    subtitle.setPointerCapture(event.pointerId)
})

subtitle.addEventListener('pointermove', event => {
    if (!subtitleDrag) return
    const dx = event.clientX - subtitleDrag.x
    const dy = event.clientY - subtitleDrag.y
    if (subtitleDrag.mode === 'move') {
        settings.subtitleX = (subtitleDrag.left + dx) / window.innerWidth
        settings.subtitleY = (subtitleDrag.top + dy) / window.innerHeight
    } else {
        settings.subtitleW = Math.max(160, Math.min(subtitleDrag.width + dx, window.innerWidth - subtitleDrag.left))
    }
    applySubtitleLayout()
})

function endSubtitleDrag() {
    if (!subtitleDrag) return
    subtitleDrag = null
    // store where the box actually ended up (after on-screen clamping)
    const rect = subtitle.getBoundingClientRect()
    settings.subtitleX = rect.left / window.innerWidth
    settings.subtitleY = rect.top / window.innerHeight
    saveSettings()
}
subtitle.addEventListener('pointerup', endSubtitleDrag)
subtitle.addEventListener('pointercancel', endSubtitleDrag)
subtitleDone.addEventListener('click', stopSubtitleEdit)
window.addEventListener('resize', applySubtitleLayout)
applySubtitleLayout()

loadLyrics(MUSIC_OPTIONS[currentMusicIndex])


insertListItens()
initMenuLinkOver()
restoreSavedLogin()
applyDevConsoleBypass()
initializeSiteAccess()
setInterval(verifySiteAccess, 500)
initializeAnnouncements().catch(error => {

    announceStatus.textContent = `${error.message}`
})

