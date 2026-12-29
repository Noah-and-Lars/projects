// The Terms of Service. Shown once, the first time someone opens the site (on any page: home, play or chat), until they
// tick the box and agree. Agreeing is remembered in this browser under TOS_KEY; change TOS_VERSION to ask everyone
// again after the terms change.
(function () {
  var TOS_VERSION = '2026-12-29', TOS_KEY = 'arcade-tos-agreed';
  // 2026-11-16: window.arcadeShowTerms() reopens the terms any time (the "Terms of Service" link in the home page footer);
  // only the automatic first-visit pop-up is skipped once agreed, on a watch or with ?notos=1
  var agreed = false;
  try { agreed = localStorage.getItem(TOS_KEY) === TOS_VERSION; } catch (e) {}
  // 2026-11-15: no pop-up on an Apple Watch: the button doesn't fit on the screen (window.ARCADE_WATCH, set at the top of each page)
  // its own check too, in case a page didn't set the flag: any watch-sized touch screen (no phone is this small)
  var isWatch = function () {
    try {
      var a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height), w = window.innerWidth || 0, h = window.innerHeight || 0;
      var t = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
      return !!window.ARCADE_WATCH || /Watch|watchOS/i.test(navigator.userAgent || '') || /[?&]watch=1/.test(location.search) || (a > 0 && a <= 340 && b <= 420) || (t && w > 0 && w <= 340 && h > 0 && h <= 420);
    } catch (e) { return false; }
  };
  var auto = !agreed && !isWatch() && !/[?&]notos=1/.test(location.search);

  var TERMS = [
    ['1. Acceptance of Terms',
      ['These Terms of Service (the "Terms") govern your access to and use of The Arcade website, including every game, page and feature made available on it and every online feature of those games, such as the Global chat, in-game chat, private messages, voice chat, video calls, live broadcasts, Social, tournaments, the Assistant and multiplayer lobbies (together, the "Site"). In these Terms, "we", "us" and "our" refer to the creators and operators of the Site, and "you" refers to any person who accesses or uses the Site.',
       'By ticking the box and selecting "Agree and continue", or by accessing or using the Site in any way, you confirm that you have read and understood these Terms and agree to be bound by them. If you do not agree, you must not use the Site.',
       'These Terms apply however you reach the Site: at any of its web addresses, on any computer, phone, tablet, television or games console, through The Arcade apps, or through a copy saved for offline use. They apply in the same way whether you use an online account, a local account or no account at all.',
       'If you are under 18, you should read these Terms together with a parent or guardian, and only use the Site with their permission. If you let another person use the Site on your device or through your account, you are responsible for making sure that they know about these Terms and follow them.',
       'Your school, workplace or internet provider may have its own rules about using websites like this one. These Terms do not give you permission to use the Site where those rules do not allow it, and you are responsible for following them.',
       'IF YOU CIRCUMVENT, SKIP, HIDE, CLOSE, BLOCK OR OTHERWISE BYPASS THESE TERMS BY ANY MEANS, SO THAT YOU DO NOT SELECT "AGREE AND CONTINUE", YOU ARE DEEMED TO HAVE ACCEPTED THESE TERMS IN FULL, WITH THE SAME EFFECT AS IF YOU HAD TICKED THE BOX AND SELECTED "AGREE AND CONTINUE".']],
    ['2. User Content and Responsibility',
      ['"User Content" means anything you type, say, send, post or share on the Site, including messages in the Global chat, in-game chat and private messages, anything you say in voice chat, anything you say or show in a video call or live broadcast, posts, photos, videos, game clips, captions, comments and replies on Social, profile pictures, player names, lobby and group names, and any other material visible to other users.',
       'You are solely responsible for your User Content and for any consequences arising from it, whether on or off the Site. This includes, without limitation, content that is rude, offensive, abusive, threatening, hateful, sexual, discriminatory, unlawful or false, or that discloses another person\'s personal information.',
       'Any consequence arising from your User Content, including complaints, bans, removal from games or lobbies, disputes with other users, action by a school or parent, or legal proceedings, is your sole responsibility. Neither the Site nor its creators accept any responsibility or liability for such consequences.',
       'Apart from the limited checks described in this section, we do not write, review, approve or endorse User Content, and we are not responsible for anything posted by any user. Content filters, such as profanity filters, are provided as a courtesy only; they are not guaranteed to be accurate or complete, and they are not a promise that you will never encounter inappropriate content.',
       'Photos and videos that you upload to Social may be held until an administrator has approved them. Clips recorded with the Site\'s own clip recorder, captions, comments, messages and other User Content may appear straight away without being checked. Approving a post does not mean that we agree with it, have confirmed that it is accurate or lawful, or accept responsibility for it.',
       'You can report a post on Social. A post that has been reported by several users may be hidden automatically until it has been looked at. We may keep, hide or remove any reported content, and we do not promise to act on every report or to tell you what was decided.',
       'What you make remains yours. By posting User Content, you give us permission, free of charge, to store, copy, resize, convert, display and share it on the Site for as long as it is on the Site, so that the Site\'s features can work.',
       'You must only post content that you made yourself or have the right to share. You must not post a photo, video or recording of another person without their permission.',
       'You can delete your own posts. Deleting something from the Site does not remove copies that other people have already saved, recorded or shared. We may also delete older posts to make room for new ones, so you should keep your own copy of anything that matters to you.',
       'You must not share personal information about yourself or any other person, including real names, addresses, telephone numbers, passwords, school names or photographs.']],
    ['3. Voice Chat, Video Calls and Text Chat',
      ['Some parts of the Site let users talk to each other by text (the Global chat, in-game chat, room chat, private messages and group chats of up to fifteen people, where every member sees every message) and by voice (voice chat in certain games). Voice chat sends audio from your microphone directly to the other players in the same lobby or room while it is switched on. It is not recorded or stored by us, and we are not able to listen to, monitor, review or moderate it.',
       'Players can also video call each other, one-to-one or in groups of up to fifteen, including players who are not their friends (unless one has blocked the other). A video call sends your camera and microphone directly to the browsers of the other people in the call. When a friend calls you, you can see their camera while the call is ringing, before you answer; a call from someone who is not your friend shows only their name until you accept. Nobody sees or hears you until you accept, and the person calling can add others to the call. Video calls are not recorded or stored by us, and we are not able to watch, listen to, monitor, review or moderate them.',
       'During a video call you can choose to share your screen. The other people in the call will then see everything on the screen, window or tab that you share, including notifications, messages and private information that appear on it. Check what is visible before you start sharing.',
       'A user with an online account can broadcast a game live. A live broadcast sends the picture and sound of the game to anyone who chooses to watch, including people without an account, and shows the broadcaster\'s player name in a public list. Viewers with an online account can chat during the broadcast. We do not record live broadcasts, and we do not watch or check them before or while they are shown.',
       'Voice chat, video calls and live broadcasts connect the browsers of the people taking part directly to each other wherever possible, and may pass through a third party\'s relay service where it is not. A direct connection can reveal your internet (IP) address to the other people taking part. If you do not want this, do not use these features.',
       'WE ARE NOT RESPONSIBLE FOR ANYTHING SAID OR SHOWN IN VOICE CHAT, VIDEO CALLS OR TEXT CHAT. NEITHER THE SITE NOR ITS CREATORS ARE RESPONSIBLE OR LIABLE FOR ANYTHING ANY USER SAYS, TYPES, SHOWS, SENDS OR SHARES, INCLUDING ANYTHING SAID, SHOWN OR WRITTEN TO YOU OR ABOUT YOU, AND ANYTHING YOU HEAR, SEE OR READ.',
       'You are solely responsible for everything you say, type or show, whether by voice, video or text, and for any consequences arising from it, in the same way as for your other User Content. Anything your microphone or camera picks up while voice chat or a video call is sending, including other people, sounds or anything else near you, is treated as said or shown by you.',
       'Other users may be able to record or share what you say, show or type without our knowledge (including by recording their screen during a video call), and we cannot prevent this. Do not say, show or type anything you would not want other people to hear, see, keep or repeat.',
       'You must not record, photograph, save or share another person\'s voice chat, video call or live broadcast without the permission of everyone who can be seen or heard in it.',
       'You use voice chat, video calls and text chat entirely at your own risk. You can mute voice chat, turn it off or leave a lobby at any time, and in a video call you can turn off your camera or microphone, decline or hang up at any time; if anything makes you uncomfortable, you should do so, and you can block any player.',
       'If someone threatens you, asks you for personal information, asks to meet you, or sends or shows you anything that upsets or worries you, stop talking to them, block them, and tell a parent, guardian, teacher or another adult you trust. If you or anyone else is in danger, contact the emergency services. The Site is not an emergency service, and we may not see a message or report in time to help.']],
    ['4. Acceptable Use',
      ['You agree not to: harass, bully, threaten or impersonate any person; post hateful, sexual, violent or unlawful content; spam or flood any chat; cheat, hack, deliberately exploit bugs or interfere with other users; attempt to disrupt, overload or attack the Site or the online services it relies on; or use the Site to break any law. The rest of this section gives more detail about these rules; the examples are not a complete list.',
       'Respect other people. You must not insult, humiliate, stalk or repeatedly contact a person who does not want to hear from you; encourage other users to target someone; encourage anyone to harm themselves or another person; share another person\'s personal information, images or private messages without their permission; or pretend to be another user, an administrator, a moderator or anyone connected with running the Site.',
       'Keep content suitable for all ages. You must not post, send, show or link to sexual or graphic content, content that promotes violence, drugs, weapons or illegal activity, scams, malware, or websites intended to trick or harm people.',
       'Play fairly. You must not use cheats, modified game files, automated scripts or bots to gain an advantage or to earn scores, medals, ranks, Tickets or tournament results, and you must not arrange results with other players. If you find a bug that gives an unfair advantage or affects security, you must not use it or share it, and you should report it through the Support page.',
       'Do not harm the Site. You must not try to get into another person\'s account, administrator tools or any part of the Site that you have not been given access to; send automated or excessive requests; get around chat filters, limits, mutes or bans; or copy, change or republish the Site in a way that misleads people into thinking that it is yours or that it is the official Site.',
       'You must not use the Site to advertise, sell or trade anything for real money, including accounts, in-game items and Tickets.',
       'We may, at any time and at our sole discretion, for any reason or no reason and without notice, remove or hide content, mute, remove or block any user, close lobbies, or restrict or terminate any person\'s access to any part of the Site.',
       'Action that we take may include a warning, deleting content, resetting scores or progress, a forced change of username, a mute, a temporary or permanent ban of an account, and a ban of the devices used with that account. We may take these steps in any order. You must not use another account, name, browser or device to get around a mute or a ban.',
       'We are not required to monitor the Site, to act on every report or breach, or to treat every case in the same way. If we do not act on a breach, that does not mean that it is allowed.']],
    ['5. Changes to Games and Content',
      ['We may add to, modify, rebalance, reset, suspend or remove any game on the Site, and any feature, level, map, item, mode, rule, score, save, achievement or setting within it, at any time, without notice and for any reason.',
       'Updates may alter gameplay, reset or remove progress, scores or in-game currency, or cause earlier versions to stop working online. The availability of a game at any time does not guarantee its continued availability.',
       'In-game currency, items, levels and other progress have no real-world value, cannot be exchanged for money or anything else of value, and may be lost at any time.',
       'Tickets are the Site\'s play currency. They are free, and they cannot be bought, sold or exchanged for money or anything outside the Site. We may change how Tickets are earned, given to friends or spent, change or remove what they can be spent on, set or change limits, and correct or remove any balance at any time.',
       'Some games and features imitate gambling, such as casino-style games, predictions on live broadcasts and bets on tournament matches. They are for entertainment only, use only pretend currency, and never involve real money. Doing well in them does not mean that you would do well at real gambling. Predictions can be hidden using the Site\'s prediction-free mode.',
       'Scores, medals, ranks, leaderboards and tournament results may be corrected, reset or removed, including where we believe that they came from cheating, a bug or an error. We may change the rules or format of a tournament, or postpone, restart or cancel it, at any time.',
       'Games may contain simulated violence, weapons, crashes, horror, flashing lights, sudden loud sounds and references to things such as smoking, alcohol or gambling, which may not be suitable for everyone. You are responsible for deciding whether a game is suitable for you, and parents and guardians are responsible for deciding whether a game is suitable for their child.']],
    // 2026-11-21: Game Updates + Discontinued Games
    ['6. Game Updates',
      ['Games on the Site are updated from time to time. Updates may come from requests and suggestions made by users, or from features, changes and fixes chosen by the developers. Making a request or suggestion does not mean that it will be added, and we may decline or ignore any request without giving a reason.',
       'If you send us a request, suggestion, idea or bug report, you agree that we may use it, change it or build on it in any way, without paying you, crediting you or asking you again.',
       'Any game may stop receiving updates at any time, for any reason or no reason, with or without notice. No user is entitled to any update, feature, fix or change to any game, or to any explanation of why a game is or is not being updated.',
       'Changes are usually described in a game\'s patch notes or in the What\'s new list, but some may be made without being announced, and descriptions may be incomplete or contain mistakes.',
       'An update may introduce new bugs, change how a game performs on your device, or mean that a game no longer works on an older device, browser or app. We do not promise to support any particular device, browser or operating system.',
       'Online play may require every player to have the same version of a game. You may need to refresh the page, update The Arcade app or save an offline copy again to receive the newest version, and an older copy may stop working online.']],
    ['7. Discontinued Games',
      ['A game may be labelled "Discontinued" on the Site. A discontinued game will no longer receive feature updates, will no longer accept or act on update requests, and will no longer receive support.',
       'A discontinued game may still receive critical security patches, critical bug fixes, or server updates needed to keep it and the Site\'s servers working. Receiving such a patch or update does not mean that the game is no longer discontinued, or that any further updates will follow.',
       'Online features, leaderboards, cloud saves and other services connected to a discontinued game may be reduced or turned off at any time. Your progress in the game may stop being saved or become unavailable.',
       'We alone decide whether and when a game is discontinued, and we do not have to give a reason. We may decide to continue a discontinued game later, but no user is entitled to this, to a replacement game, or to a copy of the game, its files or its source code.',
       'A discontinued game may still be changed or removed from the Site at any time, as described in these Terms.']],
    ['8. Termination of Site/Online Service',
      ['We may change, update, redesign, suspend, take down, relocate, discontinue or permanently terminate the Site, or any part of it, at any time, for any reason or no reason, with or without notice.',
       'This includes removing pages, games, the Global chat or any online feature, changing the Site\'s address, or ending the Site entirely. No user is entitled to any notice, explanation, refund or compensation in such an event.',
       'The Site may be unavailable from time to time for maintenance, updates, faults, heavy use or reaching the limits of the services it runs on. We do not promise any level of availability, or that any problem will be fixed within a particular time.',
       'If the Site or any part of it ends, accounts, saves, scores, messages, posts, Tickets and other data may be deleted permanently and may not be available to download or move elsewhere. The Arcade apps and offline copies may stop working in full or in part.',
       'Online features depend on services provided by third parties. Those services may become unavailable, limited or discontinued at any time, and we are not responsible for any such interruption.',
       'You may stop using the Site at any time. The parts of these Terms that by their nature should continue after your use of the Site ends, including those about User Content, disclaimers and liability, continue to apply.']],
    ['9. Data and Privacy',
      ['You may create a free Arcade account with a username and password; no email address is required. If you do, your username, a hashed (scrambled) form of your password, and your game saves, scores and settings are stored with a third-party online service (Cloudflare) so that your progress is available on other devices. Your username is public, as it is your name in the games and in chat, so you should not use your real name. You are responsible for keeping your recovery code safe; without it, a forgotten password cannot be reset. Accounts and the progress saved in them may be removed at any time, for example if the Site is shut down.',
       'If you use a local account instead, your names, settings, saves and scores are stored only in your own browser\'s storage. Clearing your browser data, using a different browser or device, or a game update may delete them, and they cannot be recovered.',
       'The Site stores information in your browser, using browser storage and a cookie, to keep you signed in, remember your settings, saves and scores, remember that you agreed to these Terms, make offline play work, and recognise your device. Blocking or clearing this storage may sign you out, delete progress or stop parts of the Site from working.',
       'Some information about online accounts can be seen by other people, including your username, profile picture, scores and progress in games, when you were last online, and your posts, comments, likes and followers on Social. Assume that anything on your profile is public.',
       'When you use online features, the information you send (such as your player name, chat messages and in-game actions) is transmitted through an online service so that other users can see it. You should not send anything you would not want other people to see.',
       'Private messages and group messages are stored by the online service so that they can be shown to the people in the conversation. "Private" means that other users outside the conversation cannot see them on the Site; it does not mean that nobody else can ever read them, as explained below.',
       'If you use the Assistant, your message, recent messages in the same conversation and information about the page or game you are on are sent to an artificial intelligence service run by a third party so that it can reply. If you choose to turn on screen pictures, a picture of your screen is sent with your message; it is not stored by us. Do not include personal information in anything you send to the Assistant.',
       'To keep the Site safe and to investigate rule-breaking, we keep records about online accounts that only the Site\'s administrators can see. These include: when your account signs in, on which device (a random ID stored in your browser, not a hardware ID), what type of browser and device you use, together with technical details about it (such as screen size, time zone, language, graphics card and how it draws a test image, and where your browser shares them, your connection type and battery level) that we combine into a fingerprint to recognise the same device, how long you play each game, which pages of the Site you open and for how long, the website that first sent you here, who you exchange private messages with and how many (not what they say), the messages you send in the Global chat (kept even after they are removed from the chat), and changes to your account such as renames and bans. In serious situations, such as threats, bullying, scams or someone being at risk, an administrator may read your private messages; each time, the reason is recorded. We do not collect your email address or real name.',
       'Some parts of the Site use services run by other companies, such as Cloudflare for accounts and online features, Google for the feedback forms and fonts, and mapping services for games that use real maps. These companies may receive technical information from your browser and handle it under their own terms and privacy policies, which we do not control.',
       'You can delete your online account at any time from the account panel. Some information may remain afterwards, such as messages that you have already sent to other people, records needed to keep the Site safe or to enforce a ban, and anything that other people have saved.',
       'We take steps to protect information, such as never storing your password in a readable form, but no website or online service is completely secure, and we cannot promise that information will never be lost, seen or taken by someone who should not have it. Use a password that you do not use anywhere else.']],
    ['10. Accounts',
      ['Usernames must follow the Site\'s rules on length and characters. You must not choose a username that is rude or offensive, that contains your real name or other personal information, or that is meant to make people think that you are someone else. Some names are reserved. There may be limits on how often you can change your username.',
       'You are responsible for everything done through your account, whether or not you did it yourself. Keep your password and recovery code secret, do not share, sell, lend or give away your account, and log out on devices that other people use. If you think that someone else has used your account, change your password as soon as you can.',
       'We will never ask you for your password or recovery code in a message, chat, post or call. Anyone who asks you for them should not be trusted, whatever name or badge they have.',
       'If you lose both your password and your recovery code, you may lose your account permanently. We may choose to help you get back in, but we do not have to, and we may refuse if we are not sure that the account is yours.',
       'We may change any account name or account status (including roles, badges, ranks, verification, mutes and bans) at any time, for any reason or no reason, without notice and without giving a reason.',
       'We may delete any account and remove it from the Site at any time, for any reason or no reason, without notice and without giving a reason. When an account is deleted, its saves, scores, friends, messages and all other associated data may be permanently lost and cannot be recovered.',
       'An account that breaks these Terms may be muted, banned or deleted, and the devices used with it may be blocked from making or using accounts. No user is entitled to an appeal, an explanation or the return of a banned or deleted account.',
       'Your account, username, badges, roles and progress are provided for use on the Site only. They are not your property and have no real-world value. When an account is deleted or renamed, its old username may become available to other people.']],
    ['11. Disclaimer of Warranties',
      ['The Site and all content on it are provided free of charge, for entertainment, on an "as is" and "as available" basis, without warranties of any kind, whether express or implied. We do not warrant that the Site will be safe, secure, error-free or continuously available, or that any defects will be corrected.',
       'Your use of the Site is at your own risk. This includes any effect on your device, data, internet connection or data allowance.',
       'Some games contain flashing lights, fast movement, camera shake or distorted images. These may cause discomfort, dizziness or motion sickness, and may trigger seizures in people with photosensitive epilepsy. If you or anyone in your family has had seizures, speak to a doctor before playing. Stop playing at once if you feel unwell, and take regular breaks.',
       'The Assistant\'s replies are written automatically by artificial intelligence. They may be wrong, incomplete, out of date or unsuitable, and they are not professional advice. Check anything important with a reliable source, and do not rely on the Assistant for medical, legal, financial or safety matters.',
       'The Site may contain links to other websites, and games may include or connect to services run by other people. We do not control them and are not responsible for their content, safety or availability.',
       'The Arcade apps are provided on the same basis as the rest of the Site. You install them at your own risk, and your device may warn you that an app comes from an unknown developer. Only download them from the Site\'s own app page or from the places it links to.']],
    ['12. Limitation of Liability',
      ['To the fullest extent permitted by law, we shall not be liable for any loss or damage of any kind arising from your use of, or inability to use, the Site. This includes, without limitation, lost progress or saved data, anything said or done by any user (including you), any change to or removal of the Site or any game, and the suspension or termination of the Site.',
       'To the fullest extent permitted by law, this also includes loss of or damage to any device, account, file or data; content that you see, hear or receive on the Site; contact or disputes between users, on or off the Site; unauthorised access to your account or information; mistakes made by the Assistant, content filters or other automatic systems; faults or interruptions in services provided by third parties; and any indirect or consequential loss.',
       'This section applies whatever the cause of the loss or damage, and even if we were told that it was possible.',
       'Nothing in these Terms excludes, restricts or changes any right, guarantee or remedy that you have under the law, including consumer law, and that cannot legally be excluded, restricted or changed.']],
    ['13. Changes to These Terms',
      ['We may amend these Terms at any time. When the Terms change, the Site may ask you to agree to them again. Your continued use of the Site after any change constitutes your acceptance of the amended Terms.',
       'The date at the top of these Terms shows when they were last updated. The version shown on the Site is the current version and replaces all earlier versions.',
       'If you do not agree to the amended Terms, you must stop using the Site, and you may delete your account. Changes apply from the time they appear on the Site.']],
    ['14. General',
      ['If any provision of these Terms is found to be unenforceable, the remaining provisions remain in full force and effect. Our failure to enforce any provision does not waive our right to enforce it later. These Terms constitute the entire agreement between you and us regarding your use of the Site.',
       'Examples in these Terms, including anything that follows words such as "including" or "such as", are given to help explain them and are not complete lists. Headings are there to make the Terms easier to read and do not change their meaning.',
       'The Site\'s own name, logo, design and original games belong to their creators. Some games, models, music, images, software and other materials on the Site were made by other people and belong to them. Names, brands and trademarks belonging to other people are used only to identify them, and do not mean that their owners support, sponsor or have approved the Site.',
       'You may not transfer your rights or responsibilities under these Terms to another person. We may transfer the running of the Site to someone else, and these Terms will continue to apply.',
       'Questions about these Terms, bug reports and other requests can be sent through the Support page. We read what we receive, but we do not promise to reply.']],
    // 2026-11-16: shown in capitals in a red box (third item = red)
    ['15. USER\'S FAILURE TO READ THE TERMS OF SERVICE',
      ['ANY COMPLAINTS, CLAIMS, DISPUTES, LOSSES OR PROBLEMS OF ANY KIND ARISING FROM, OR IN CONNECTION WITH, A USER\'S FAILURE TO READ THESE TERMS OF SERVICE ARE THE SOLE RESPONSIBILITY AND LIABILITY OF THAT USER. NEITHER THE SITE NOR ITS CREATORS ACCEPT ANY RESPONSIBILITY OR LIABILITY FOR THEM.',
       'IT IS YOUR RESPONSIBILITY TO READ THESE TERMS IN FULL, CAREFULLY AND FROM BEGINNING TO END, BEFORE YOU ACCESS OR USE THE SITE, AND TO MAKE SURE THAT YOU UNDERSTAND THEM. IF ANY PART OF THESE TERMS IS UNCLEAR TO YOU, YOU SHOULD NOT USE THE SITE UNTIL IT IS CLEAR.',
       'IF YOU NEED HELP UNDERSTANDING ANY PART OF THESE TERMS, ASK A PARENT, GUARDIAN OR ANOTHER ADULT YOU TRUST TO READ THEM WITH YOU BEFORE YOU USE THE SITE.',
       'BY TICKING THE BOX AND SELECTING "AGREE AND CONTINUE", OR BY ACCESSING OR USING THE SITE IN ANY WAY, YOU CONFIRM THAT YOU HAVE READ AND UNDERSTOOD THESE TERMS IN FULL. YOU AGREE THAT YOU CANNOT RELY ON A FAILURE TO READ, SKIM OR UNDERSTAND ANY PART OF THESE TERMS AS AN EXCUSE, DEFENCE OR GROUND FOR ANY COMPLAINT OR CLAIM, AND THAT THESE TERMS APPLY TO YOU IN FULL WHETHER OR NOT YOU HAVE READ THEM.',
       'THESE TERMS CAN BE READ AGAIN AT ANY TIME USING THE "TERMS OF SERVICE" LINK AT THE BOTTOM OF THE HOME PAGE. IT IS YOUR RESPONSIBILITY TO REREAD THEM FROM TIME TO TIME, AND WHENEVER YOU ARE ASKED TO AGREE TO THEM AGAIN, SO THAT YOU ARE AWARE OF ANY CHANGES.'], true]
  ];

  var css = '#tosPop{position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483000;display:grid;place-items:center;padding:16px;background:rgba(2,2,3,.78);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);font-family:inherit;color:var(--text,#f4f4f5)}' +
    '#tosPop *{box-sizing:border-box}' +
    '#tosPop .tbox{width:min(720px,100%);max-height:calc(100vh - 32px);display:flex;flex-direction:column;background:var(--panel,#121215);border:1px solid rgba(255,255,255,.12);border-radius:20px;box-shadow:0 30px 80px rgba(0,0,0,.6);overflow:hidden}' +
    '#tosPop .thead{padding:20px 24px 12px}#tosPop .thead small{display:block;color:var(--accent-2,#3ddc97);font-weight:800;letter-spacing:.12em;text-transform:uppercase;font-size:12px}' +
    '#tosPop h2{margin:6px 0 4px;font-size:26px}#tosPop .thead p{margin:0;color:var(--muted,#a1a1aa);font-size:14px;line-height:1.5}' +
    '#tosPop .tbody{flex:1;overflow:auto;padding:4px 24px 16px;border-top:1px solid rgba(255,255,255,.08);border-bottom:1px solid rgba(255,255,255,.08);background:rgba(0,0,0,.15)}' +
    '#tosPop h3{margin:18px 0 6px;font-size:16px}#tosPop .tbody p{margin:0 0 8px;color:#c9c9cf;font-size:14px;line-height:1.55}' +
    '#tosPop .tnotice{margin:16px 0 4px;padding:12px 14px;border:1px solid rgba(255,90,90,.45);border-left:4px solid #ff5a5a;border-radius:10px;background:rgba(255,60,60,.08)}' +
    '#tosPop .tnotice.tred{margin:10px 0}#tosPop .tnotice.tred p{margin:0}' +
    '#tosPop .tnotice h3{margin:0 0 8px;color:#ff8a8a;letter-spacing:.02em}#tosPop .tnotice p{color:#f4f4f5;font-weight:700;font-size:13px;letter-spacing:.01em}' +
    '#tosPop label.off{opacity:.45;cursor:not-allowed}#tosPop label.off input{cursor:not-allowed}' +
    '#tosPop .tfoot{padding:14px 24px 18px;display:flex;flex-direction:column;gap:12px}' +
    '#tosPop label{display:flex;gap:10px;align-items:flex-start;font-size:14px;line-height:1.45;cursor:pointer}#tosPop input{width:20px;height:20px;margin:1px 0 0;flex:none;accent-color:var(--accent,#ff5a2c);cursor:pointer}' +
    '#tosPop button{align-self:flex-end;border:0;border-radius:10px;padding:12px 22px;font:inherit;font-weight:600;font-size:15px;background:#f4f4f5;color:#08080a;cursor:pointer}' +
    '#tosPop button:disabled{background:#25252c;color:#74747f;cursor:not-allowed}#tosPop .thint{font-size:12px;color:var(--muted,#a1a1aa)}' +
    '@media (max-width:520px){#tosPop h2{font-size:22px}#tosPop .thead,#tosPop .tbody,#tosPop .tfoot{padding-left:16px;padding-right:16px}#tosPop button{align-self:stretch}}' +
    // any very short screen that still gets the pop-up: full screen, so the tick box and button always fit
    '@media (max-height:460px){#tosPop{padding:0}#tosPop .tbox{max-height:none;height:100%;border-radius:0}#tosPop .thead{padding:8px 10px 6px}#tosPop .thead p{display:none}#tosPop h2{font-size:16px}#tosPop .tbody,#tosPop .tfoot{padding:6px 10px}#tosPop .tfoot{gap:6px}#tosPop label,#tosPop .tbody p{font-size:12px}#tosPop button{padding:8px;align-self:stretch}}';

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function show(again) {
    if (!again && isWatch()) return; // checked again once the page has its real size
    if (document.getElementById('tosPop')) return;
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var d = document.createElement('div'); d.id = 'tosPop'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'tosTitle');
    var body = TERMS.map(function (s) { if (s[2]) return '<div class="tnotice"><h3>' + esc(s[0]) + '</h3>' + s[1].map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</div>'; return '<h3>' + esc(s[0]) + '</h3>' + s[1].map(function (p) { return /^IF YOU CIRCUMVENT/.test(p) ? '<div class="tnotice tred"><p>' + esc(p) + '</p></div>' : '<p>' + esc(p) + '</p>'; }).join(''); }).join('');
    d.innerHTML = '<div class="tbox"><div class="thead"><small>The Arcade</small><h2 id="tosTitle">Terms of Service</h2>' +
      '<p>Please read these Terms carefully before using the Site. Last updated 29 December 2026.</p></div>' +
      '<div class="tbody" tabindex="0">' + body + '</div>' +
      '<div class="tfoot"><label id="tosLabel" class="off"><input type="checkbox" id="tosCheck" disabled><span>I have read and agree to the Terms of Service. I acknowledge that I am solely responsible for everything I post on the Site, that games may be changed or removed at any time, and that the Site may be changed, taken down or terminated at any time.</span></label>' +
      '<span class="thint" id="tosHint">Scroll to the bottom of the terms to continue.</span><button id="tosOk" disabled>Agree and continue</button></div></div>';
    document.body.appendChild(d);
    var keep = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    var cb = d.querySelector('#tosCheck'), ok = d.querySelector('#tosOk'), hint = d.querySelector('#tosHint');
    var close = function () { d.remove(); st.remove(); document.documentElement.style.overflow = keep; };
    if (again && agreed) { cb.checked = true; ok.disabled = false; hint.style.visibility = 'hidden'; ok.textContent = 'Close'; }
    // the tick box only unlocks once the terms have been scrolled to the very bottom
    var tb = d.querySelector('.tbody'), lab = d.querySelector('#tosLabel'), read = false;
    var unlock = function () { if (read) return; read = true; cb.disabled = false; lab.className = ''; if (!cb.checked) hint.textContent = 'Tick the box to continue.'; };
    var atEnd = function () { if (tb.scrollTop + tb.clientHeight >= tb.scrollHeight - 6) unlock(); };
    tb.addEventListener('scroll', atEnd); setTimeout(atEnd, 300);
    if (again && agreed) unlock();
    cb.addEventListener('change', function () { ok.disabled = !cb.checked; hint.style.visibility = cb.checked ? 'hidden' : 'visible'; });
    ok.addEventListener('click', function () {
      if (!cb.checked) return;
      try { localStorage.setItem(TOS_KEY, TOS_VERSION); } catch (e) {}
      agreed = true; close();
    });
    // nothing else on the page can be used until they agree (once agreed, a reopened copy closes with Escape or a click outside)
    d.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); if (agreed) close(); } });
    d.addEventListener('click', function (e) { if (e.target === d && agreed) close(); });
    setTimeout(function () { try { d.querySelector('.tbody').focus(); } catch (e) {} }, 50);
  }
  window.arcadeShowTerms = function () { show(true); };
  if (!auto) return;
  if (document.body) show(); else document.addEventListener('DOMContentLoaded', function () { show(); });
})();
