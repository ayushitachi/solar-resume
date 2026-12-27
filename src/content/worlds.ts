// Every world, every place and every word on the page. Edit here; nothing else needs to change.
// lat and lon put a place on its globe. "spots" are the landmarks you can fly between on the ground.
// "custom" is a real custom from the culture the world is named after. "folk" are invented locals; what they say about the work is true.
// "at" is the landmark a local stands beside, counted from 0.
// A landmark can have a "story": a tale from its world, then the real work it stands for. The locals keep the stories instead of
// saying a line of their own, except on Shigoto, which has none yet. Check every fact in "work" and "steps" against the code
// or the resume.

import type { World } from '../types';

export const WORLDS: World[] = [
  {
    key: 'sun',
    name: 'Ayush',
    topic: 'About me',
    word: 'Sanskrit, आयुस्: life',
    color: '#ffb35c',
    lead: 'Everything here orbits a person. I build for the web, and I have played piano and guitar for the past 6 or 7 years.',
    facts: [
      ['I play', 'Piano and guitar'],
      ['I listen to', 'A lot of jazz'],
      ['I watch', 'Science fiction'],
      ['I have tried', 'Scuba diving'],
    ],
  },
  {
    key: 'shigoto',
    name: 'Shigoto',
    topic: 'Work',
    word: 'Japanese, 仕事: work',
    color: '#f0a3b4',
    lead: 'A valley like old Japan, between a great white mountain and the sea. Islands float over a lake of cherry trees for one team I have built with, and stand in the bay for the other. Each one is shaped after a piece of work.',
    custom: {
      word: 'Otsukaresama',
      means: 'Japanese: thank you for your hard work',
      text: 'People say it to each other at the end of the day. Here they say it on the way home, under the red gates.',
    },
    places: [
      {
        key: 'pocketpills',
        name: 'PocketPills',
        kind: 'The floating islands',
        lat: 12,
        lon: -24,
        size: 0.62,
        tint: '#f0a3b4',
        folk: [
          {
            name: 'Ren',
            at: 1,
            role: 'island keeper',
          },
          {
            name: 'Hana',
            at: 0,
            role: 'gardener',
          },
          {
            name: 'Sora',
            at: 2,
            role: 'guide',
          },
          {
            name: 'Kaede',
            at: 4,
            role: 'blossom keeper',
          },
        ],
        lead: 'Software Development Engineer, September 2024 to now.',
        stats: [
          ['100K+', 'people use the site every day'],
          ['26K+', 'drug pages built ahead of time'],
        ],
        spots: [
          {
            name: 'The big move',
            text: 'Moved the site from Angular to Next.js while 100K+ people used it every day.',
            story: {
              tale: 'This island used to lie beyond the mountain. People had their gardens on it, and nobody could leave one for even a day. So it was carried here through the air with everyone still at home. Hana remembers watering the plum trees on each morning of the journey, and looking up now and then to see that the mountain had moved a little. The tea never spilled.',
              work: 'I led the move of PocketPills from Angular to Next.js. More than 100,000 people use the site every day, so there was never a quiet moment to do it in. It was also the time to ask how each kind of page should reach people. The 26,000 and more drug pages never have to be worked out while someone waits, so they are built ahead. Blogs are drawn on the server, and landing pages do some of each. The look of a page can stay the same while everything under it changes.',
              steps: [
                ['Angular', 'Where the site lived.'],
                ['100K+ a day', 'All of them still using it.'],
                ['Each page type', 'Built ahead, on request, or both.'],
                ['Next.js', 'Where it lives now.'],
              ],
            },
          },
          {
            name: 'Micro frontends',
            text: 'Split Blogs, Drugs and Landing into separate apps with Module Federation and Turborepo.',
            story: {
              tale: 'Ren keeps three islands, and can tell you about the time when they were one great rock. If somebody mended a roof, the whole rock heard the hammer. Then it was cut in three. Each island has its own weather now, and its own people to mend things. They still fly in step, and from the shore you would never guess that they aren’t one.',
              work: 'When a front end is one big app, every release carries all of it. I split the PocketPills site into three: Blogs, Drugs and Landing. A change to an article no longer has to rebuild the drug pages. Module Federation is what lets them fly in step. One app can publish a part of itself, and another can load that part while the page is running, instead of keeping a copy. Turborepo holds all three in one repository and knows which depends on what, so it builds only what has changed.',
              steps: [
                ['One big app', 'Every release carries it all.'],
                ['Three apps', 'Blogs, Drugs and Landing.'],
                ['Shared parts', 'Loaded while the page runs.'],
                ['One site', 'That is all a visitor sees.'],
              ],
            },
          },
          {
            name: 'Sign-up hall',
            text: 'Built a sign-up system with five flows: B2B in four variations, Pass, Regular, Partial and Drug Partner.',
            story: {
              tale: 'Five streams come over the edge here, and Sora stands where you can see them all. Each one rises somewhere else and has its own idea of the way down. Visitors ask Sora which is the right one. Sora points at the lake below, where you can’t tell the five apart any more, and says that it depends on where you were standing when you got thirsty.',
              work: 'I own the sign-up system at PocketPills. It has five flows: B2B, which comes in four variations, and then Pass, Regular, Partial and Drug Partner. People come for different reasons, so they can’t all be asked the same things in the same order. But every flow has to end at the same place, with one account. That is why sign-up and account merging belong together. Someone who comes down a second stream is still the same person, and should find what they left the first time.',
              steps: [
                ['Who is it?', 'One of five kinds of visitor.'],
                ['Their own flow', 'B2B alone has four variations.'],
                ['Known already?', 'Then the accounts are merged.'],
                ['One account', 'Whichever stream it was.'],
              ],
            },
          },
          {
            name: 'Design system',
            text: 'Built the 12-column design system and UI library, with a config-driven UI on top.',
            story: {
              tale: 'Nobody carved these columns. The rock cooled, and it cooled into twelve. Carpenters fly up from the valley to measure against them, because a door that fits here will fit any house below. The oldest of them say the columns saved the valley more arguments than any judge. Before you ask how wide a thing should be, you go up and look.',
              work: 'I created the design system that all PocketPills projects use. It starts with a grid of 12 columns. Twelve is a good number, because it divides into halves, thirds, quarters and sixths, and they all share the same lines. On the grid sits a UI library, so a part is made once and used everywhere. On top of that I built a config-driven UI. A page is written down as data, which says what parts it has and in what order, and the site draws it from that. A new page needs no change to the code.',
              steps: [
                ['12 columns', 'Halves, thirds and quarters line up.'],
                ['UI library', 'Each part is made once.'],
                ['A config', 'A page, written down as data.'],
                ['A new page', 'With no change to the code.'],
              ],
            },
          },
          {
            name: 'Launch pages',
            text: 'Built animated GSAP landing pages for the Novo Nordisk (Ozempic) partnership.',
            story: {
              tale: 'In other valleys the cherry trees flower for one week, and people take the day off to see it. On this island it is always that week. Kaede looks after the trees, and says the secret is never to let them open all at once. One branch goes first. The next waits until you have looked up. By then you have stopped walking, and that is all a flower ever wanted.',
              work: 'A launch page has a few seconds to make someone stop. I built these ones at PocketPills for the partnership with Novo Nordisk, the company behind Ozempic, and used GSAP for the movement. Landing pages there are partly built ahead of time. The part that never changes arrives at once, so there is something to read straight away, and the rest is filled in as it is ready. Then the movement can lead the eye from one thing to the next, on a page that is already there.',
              steps: [
                ['Page opened', 'A few seconds to make them stop.'],
                ['Fixed part', 'Built ahead, so it comes at once.'],
                ['The rest', 'Filled in as it is ready.'],
                ['Movement', 'GSAP leads the eye.'],
              ],
            },
          },
          {
            name: 'The edge',
            text: 'Optimised the routing between the Vercel edge and Next.js, which cut its cost, and built the blog service on Strapi and GraphQL.',
            story: {
              tale: 'This island is long and thin, and the water leaves it at the very tip. An old couple used to carry each bucket from the tip to the house in the middle, look at it, and carry it back out to be poured. One summer they moved their stools to the end of the ledge. The water still goes to the same places. It only stopped being carried so far.',
              work: 'Every place that a request stops at costs time and money. I optimised the routing between the Vercel edge, which is the first place it reaches, and Next.js, and that cut what the infrastructure costs. I also architected an API gateway that keeps business routes and internal ones apart. And behind the blog pages I built the service that feeds them. Writers work in Strapi, the pages ask for articles with GraphQL, and every answer is brought into one shape before a page sees it.',
              steps: [
                ['A request', 'Someone wants to read an article.'],
                ['Vercel edge', 'The first place it reaches.'],
                ['Next.js', 'Draws the page.'],
                ['Blog service', 'Strapi, asked through GraphQL.'],
              ],
            },
          },
        ],
        links: [['Visit PocketPills', 'https://www.pocketpills.com']],
      },
      {
        key: 'feedants',
        name: 'FeedAnts',
        kind: 'The bay',
        lat: -16,
        lon: 34,
        size: 0.4,
        tint: '#7fd4e0',
        folk: [
          {
            name: 'Kiri',
            at: 0,
            role: 'boat hand',
          },
          {
            name: 'Umi',
            at: 2,
            role: 'harbour master',
          },
        ],
        lead: 'Full-stack developer trainee, remote, June 2023 to August 2024.',
        stats: [
          ['70%', 'less video load time'],
          ['60%', 'faster site'],
        ],
        spots: [
          {
            name: 'Streaming',
            text: 'Moved video to HLS streaming, which cut load time by 70%.',
            story: {
              tale: 'Kiri works the boats, and remembers when films came to the bay whole. The village sat on the sand and waited while one enormous crate was rowed ashore, and the children were asleep before it was open. Now it comes down these three falls instead, one wide, one middling and one thin. The first drops are enough to begin with, and nobody has slept through a beginning since.',
              work: 'At FeedAnts I built adaptive video streaming with HLS, and videos took 70% less time to load. HLS cuts a video into pieces that last a few seconds, and keeps each piece in several qualities. A small playlist says where they all are. The player needs only the first piece to start. After that it watches how fast the pieces arrive, and picks a better or a lighter one for the next few seconds. On a bad connection the picture gets softer for a while, and the film goes on.',
              steps: [
                ['One video', 'Too big to wait for.'],
                ['Short pieces', 'Each in several qualities.'],
                ['A playlist', 'Says where the pieces are.'],
                ['Playing', 'After the first piece.'],
              ],
            },
          },
          {
            name: 'Uploads',
            text: 'Compressed files and sent them in chunks, which halved upload time.',
            story: {
              tale: 'They say that whoever set these stones on top of one another was not strong. A strong person would have tried to lift the whole tower, and be standing there still. This one squeezed the water out of the moss, broke the rock where it wanted to break, and carried it over the bay a piece at a time. Every piece had a number on it, so the last evening was easy.',
              work: 'Sending a video is the hard direction, because most connections are slower going up than coming down. I did two things about it at FeedAnts, and uploads took half the time. First the video is compressed, so there is less of it to send. Then it is sent in chunks. A chunk that gets lost can be sent again by itself, without starting the whole film over. Once they have all arrived, they are put back in order.',
              steps: [
                ['Compress', 'Less of it to send.'],
                ['Cut', 'Into small chunks.'],
                ['Send', 'A lost one goes again by itself.'],
                ['Join', 'Back in order at the other end.'],
              ],
            },
          },
          {
            name: 'Shipping',
            text: 'Set up Docker and CI/CD, which halved deployment failures.',
            story: {
              tale: 'Umi is the harbour master, and every ship that leaves this bay has to pass under Umi’s arch. If a mast is too tall, it is found out here, in calm water, with everyone still able to swim home. Captains complained at first. Then came the autumn storms, and only half as many boats had to be towed back as the year before. Now they salute.',
              work: 'At FeedAnts I set up Docker and CI/CD, and deployment failures fell by half. The pipeline is the arch. Every change goes the same way, through the same steps, and one that breaks is stopped there and not in front of the people using the site. Docker makes sure that the ship is the same on both sides of the arch. The app is packed with everything it needs, so it doesn’t matter whose computer it was built on.',
              steps: [
                ['A change', 'It goes in one way only.'],
                ['Packed', 'Docker puts in all it needs.'],
                ['The pipeline', 'The same steps every time.'],
                ['Released', 'With half the failures.'],
              ],
            },
          },
          {
            name: 'Community',
            text: 'Built nested comments, Google and Apple sign-in, and full account deletion.',
            story: {
              tale: 'First there was one island. Someone settled beside it to be near a friend, and someone else settled beside them, and so it grew. In the evening people call from rock to rock. An answer goes to whoever spoke, and the answer to that one goes a rock further. When a family moves away, the neighbours take down their lamps, every one, because that was the promise.',
              work: 'I built the parts of FeedAnts that people meet each other through. Signing in with Google or Apple came first, using OAuth, and user retention went up by 70%. Then the API for nested comments, where every reply can have replies of its own, as deep as people want to talk. I also led full account deletion. When someone leaves, the delete runs on through MongoDB to everything that hangs from their account. Being easy to leave is a part of being good to join.',
              steps: [
                ['Sign in', 'With Google or Apple.'],
                ['Comment', 'Say the first thing.'],
                ['Reply', 'And reply to the reply.'],
                ['Leave', 'And everything goes with you.'],
              ],
            },
          },
        ],
        links: [['Visit FeedAnts', 'https://feedants.com']],
      },
    ],
  },
  {
    key: 'taito',
    name: 'Taito',
    topic: 'Skills',
    word: 'Finnish: skill',
    color: '#8fe0c0',
    lead: 'One forest goes right round this world. Every giant tree in it is a skill, and each kind of craft has a season of its own. In Finland anyone may walk in any forest, so go where you like.',
    custom: {
      word: 'Talkoot',
      means: 'Finnish: neighbours working together, for no pay',
      text: 'No one tends a giant alone. A crowd gathers, works, eats together by the fire and goes home.',
    },
    places: [
      {
        key: 'interface',
        name: 'Interface',
        kind: 'Where it is summer',
        lat: 22,
        lon: -30,
        size: 0.46,
        tint: '#9be07a',
        folk: [
          {
            name: 'Aino',
            at: 2,
            role: 'tree keeper',
          },
          {
            name: 'Eero',
            at: 3,
            role: 'guide',
          },
        ],
        lead: 'Everything a person sees and touches. Follow the light along the roots: that is a page, passing every tree it needs on its way to someone’s screen.',
        spots: [
          {
            name: 'Next.js',
            story: {
              tale: 'In this corner of the forest summer never ends, and one tree has three kinds of branch. Some put out their leaves long before anyone comes. Some wait until a visitor looks up. And some keep a few leaves ready and grow the rest while you watch. Walkers ask which kind is best, and the forest’s answer is that it depends on who is coming.',
              work: 'I made the same choice at PocketPills, one kind of page at a time. The 26,000 and more drug pages are built ahead of time, so they only have to be handed over. Blog pages are drawn on the server when someone asks for one. Landing pages use partial prerendering, which sends the fixed part at once and fills in the rest as it is ready. All three live in one framework, and that is what makes Next.js worth learning well.',
              steps: [
                ['A page is asked for', 'What it is decides how it is made.'],
                ['Drugs: ready', '26K+ pages, built ahead of time.'],
                ['Blogs: fresh', 'Drawn on the server for each request.'],
                ['Landing: both', 'The fixed part first, then the rest.'],
              ],
            },
          },
          {
            name: 'React',
            story: {
              tale: 'This tree is never in a hurry. It holds back every leaf until a bird lands on the branch below, and it never grows the same leaf twice in a day. Strangers think it is lazy. The people who live here know that it is the reason it can stand so tall on so little water.',
              work: 'At FeedAnts I made the site 60% faster with the same three habits. Lazy loading leaves code out of the first download until someone needs it. Suspense shows something sensible in its place while it arrives. Memoization remembers a result, so React doesn’t work it out again when nothing has changed. None of them is clever alone. Together they mean the browser only does the work that a visitor can see.',
              steps: [
                ['Lazy loading', 'Code arrives when it is needed.'],
                ['Suspense', 'Something to see while it loads.'],
                ['Memoization', 'No work is done twice.'],
                ['60% faster', 'The FeedAnts site, after all three.'],
              ],
            },
          },
          {
            name: 'TypeScript',
            story: {
              tale: 'Aino has kept this tree since it was a seedling, and calls it the most stubborn thing in the forest. It refuses to put out a branch until it knows what the branch is for. People used to laugh at Aino for waiting. Then a winter storm came through, and in the morning this was the tree that everybody was standing under.',
              work: 'This whole system is written in TypeScript, and so is Droplet. Every world, place, person and story you meet here has its shape described in one small file. If I write a story and forget one of its parts, the page can’t be built, and I hear about it before you do. That matters most when something large has to change, because the compiler lists every place that still expects the old shape.',
              steps: [
                ['Describe it', 'What a world or a story must have.'],
                ['Write it', 'The words and the engine use those shapes.'],
                ['tsc reads it all', 'A missing part stops the build.'],
                ['Then it ships', 'Only what passed gets out.'],
              ],
              links: [['Read the types', 'https://github.com/ayushitachi/solar-resume/blob/main/src/types.ts']],
            },
          },
          {
            name: 'Angular',
            story: {
              tale: 'Eero is a guide, and this is the tree Eero grew up in. When the village moved to another one, people wanted to leave overnight. Eero asked them to walk through every room of the old house first, and to say what each was used for. You can’t carry a home to a new tree, Eero says, if you never learned how you lived in the old one.',
              work: 'I led the move of the PocketPills platform from Angular to Next.js, while more than 100,000 people used it every day. An Angular app is usually drawn in the browser, once its code has arrived. Next.js can send a page that is already drawn. So this was a change in how pages reach people, and not only in how they are written. On the other side, Blogs, Drugs and Landing became front ends of their own. It is also why I know Angular from both sides.',
              steps: [
                ['One Angular app', 'The platform as it was.'],
                ['Next.js', 'Pages can arrive already drawn.'],
                ['Three front ends', 'Blogs, Drugs and Landing.'],
                ['100K+ a day', 'People who used it all the while.'],
              ],
            },
          },
          { name: 'Redux' },
          {
            name: 'GSAP',
            story: {
              tale: 'When the wind drops, the leaves of this tree turn over one by one, from the lowest branch to the crown, and then all of them at once. No one has ever seen it get the order wrong. Children sit under it and try to guess which leaf comes next, and by the third evening they can hum it like a tune.',
              work: 'Animation on a page is mostly a question of order. GSAP keeps many movements on one timeline, so each can start when another has got far enough, and the whole of it can be paused or played back like a recording. I used it to build the animated landing pages for PocketPills’ partnership with Novo Nordisk, the company that makes Ozempic.',
              steps: [
                ['One timeline', 'Every movement has a place on it.'],
                ['Set the order', 'What waits, and what overlaps.'],
                ['Ease each move', 'So that nothing starts or stops dead.'],
                ['Landing pages', 'For the Novo Nordisk partnership.'],
              ],
            },
          },
          {
            name: 'HTML and CSS',
            story: {
              tale: 'Look up from the foot of this tree and count. However high you climb, there are always twelve boughs to a ring, and the houses built among them line up without anyone measuring. New families don’t ask where a wall should go. They count boughs, and the tree has already decided.',
              work: 'I built the design system that all PocketPills projects share: a grid of 12 columns, and a library of parts that sit on it. On top of that I built a UI that is driven by configuration. A new page is a description of which parts to use and in what order, so it needs no new code. The grid keeps strangers’ work lined up with mine, and the library means that a button is only ever solved once.',
              steps: [
                ['12 columns', 'The grid that everything sits on.'],
                ['UI library', 'Parts shared by every project.'],
                ['A config', 'Says which parts, and in what order.'],
                ['A new page', 'With no code to change.'],
              ],
            },
          },
        ],
      },
      {
        key: 'services',
        name: 'Services',
        kind: 'Where it is autumn',
        lat: 24,
        lon: 30,
        size: 0.42,
        tint: '#ff9d4a',
        folk: [
          {
            name: 'Helmi',
            at: 0,
            role: 'night listener',
          },
          {
            name: 'Onni',
            at: 2,
            role: 'sorter',
          },
        ],
        lead: 'What answers when the interface asks. The light in these roots is a question, on its way to whoever knows the answer.',
        spots: [
          {
            name: 'Node.js',
            story: {
              tale: 'Helmi listens at night. Put your ear to this trunk, Helmi says, and you will hear a great many voices, and only one listener. It never holds a conversation up to finish another. It hears a word from one, passes it on, and has turned to the next before the first has drawn breath.',
              work: 'That is a fair picture of Node.js, which waits on many connections at once instead of blocking on any of them. It suits a terminal well. In Droplet, each key you press goes to a Node.js server in your own container, over a connection that stays open. The server hands it to a real bash shell through node-pty, and sends back whatever the shell prints, as it prints it. Most of the time nobody is typing, and then it costs almost nothing.',
              steps: [
                ['You press a key', 'In the terminal on the page.'],
                ['Socket.IO', 'Carries it over an open connection.'],
                ['node-pty', 'Gives it to a real shell.'],
                ['bash answers', 'And its output goes back the same way.'],
              ],
              links: [['Read the terminal', 'https://github.com/ayushitachi/Droplet/blob/main/runner/src/pty.ts']],
            },
          },
          {
            name: 'Express',
            story: {
              tale: 'This is the tree with the two doors. Knock on the first and someone sees that your things are packed. Knock on the second and someone finds you a room. The leaves fall and fall around it, and the two doorkeepers have never once done each other’s work.',
              work: 'Droplet’s orchestrator is a small Express server with two routes. The first, /project, prepares the files: if your workspace has none yet, it copies in a starter for the language you picked. The second, /start, looks for a deployment with your workspace’s name, and creates one only if there isn’t any. So asking twice is harmless. You get the same machine, and not a second one.',
              steps: [
                ['POST /project', 'A name and a language.'],
                ['Starter files', 'Copied only if there are none.'],
                ['POST /start', 'Is this workspace running?'],
                ['One machine', 'Created once, however often you ask.'],
              ],
              links: [
                [
                  'Read both routes',
                  'https://github.com/ayushitachi/Droplet/blob/main/orchestrator-simple/src/index.ts',
                ],
              ],
            },
          },
          {
            name: 'GraphQL',
            story: {
              tale: 'Everything that falls in this wood comes to Onni in the end: long leaves, torn ones, leaves still holding a berry. Onni sorts them on a flat stone. What the runners carry away is always the same neat bundle, and nobody at the far end has to know what the autumn looked like.',
              work: 'I built the PocketPills blog service on Strapi, a content system where writers keep their articles. Its answers are deeply nested, and their shape follows how the content is stored, which isn’t how a page wants to read it. With GraphQL a page asks for exactly the fields it needs. I then normalise every answer into one data layer, so the parts of the page see the same tidy shape wherever a story came from.',
              steps: [
                ['Strapi', 'Where writers keep the articles.'],
                ['GraphQL', 'Asks for the fields a page needs.'],
                ['One data layer', 'Every answer in the same shape.'],
                ['Blog pages', 'Never see the difference.'],
              ],
            },
          },
          {
            name: 'MongoDB',
            story: {
              tale: 'A family once asked this forest to forget them. It was harder than it sounds. Their names were cut into the trunk, but there were also notes pinned to other people’s branches, and answers to those notes, and answers to the answers. It took a whole autumn to find them all, and the forest has kept better count since.',
              work: 'At FeedAnts I led full account deletion. When someone leaves, removing the account is the easy part. What they made is spread across many collections, so the delete has to cascade: from the person to what they own, and on to whatever hangs from that. I also built the API for nested comments there, where a reply can have replies of its own. It is the same tree, met from the other end.',
              steps: [
                ['Delete me', 'One request from the person leaving.'],
                ['What is theirs', 'Found in every collection.'],
                ['Cascade', 'What hangs from it goes too.'],
                ['Nothing left', 'No loose ends that point to nobody.'],
              ],
            },
          },
          { name: 'Redis' },
        ],
      },
      {
        key: 'platform',
        name: 'Platform',
        kind: 'Where it is winter',
        lat: -24,
        lon: 32,
        size: 0.44,
        tint: '#a9c8ff',
        folk: [
          {
            name: 'Veikko',
            at: 0,
            role: 'box maker',
          },
          {
            name: 'Lumi',
            at: 2,
            role: 'joiner',
          },
        ],
        lead: 'How the work gets built, split and shipped. Nothing here stops for the snow: the light in the roots is a release, going out.',
        spots: [
          {
            name: 'Docker',
            story: {
              tale: 'Veikko makes boxes, and has strong opinions about them. A box should hold everything the thing inside will need, and it should open the same way in a warm kitchen and on a frozen lake. People used to carry things through the snow in their arms, and half of what they set out with arrived broken.',
              work: 'At FeedAnts I set up Docker and a CI/CD pipeline, and deployment failures fell by half. An image holds the app with everything it needs, so what was tested is what runs. The pipeline does the steps the same way every time, so no one has to remember them. Droplet leans on the same idea from another side. Every workspace is a container started from one image, so your mess stays in your box.',
              steps: [
                ['Push the code', 'That is all a person has to do.'],
                ['CI builds a box', 'The app, with all it needs.'],
                ['Same box', 'On every machine it goes to.'],
                ['Half the failures', 'In deployments at FeedAnts.'],
              ],
              links: [['Read Droplet’s image', 'https://github.com/ayushitachi/Droplet/blob/main/runner/Dockerfile']],
            },
          },
          {
            name: 'Kubernetes',
            story: {
              tale: 'Break a branch from this tree in the evening, and by morning there is another in its place. The people of the snow say it keeps a drawing of itself somewhere under the ice, and that all winter long it does nothing but compare. Nobody tells it to grow. They only ever change the drawing.',
              work: 'Kubernetes works from such a drawing. You describe what should exist, and it keeps making that true. For Droplet the drawing is one YAML file with a placeholder where the name should be. The orchestrator puts in the name of your workspace and submits three things: a deployment that keeps one container running, a service that finds it, and an ingress that gives it an address. Removing a workspace means deleting the same three.',
              steps: [
                ['One template', 'A YAML file with a gap for the name.'],
                ['Fill in the name', 'Yours, all the way through.'],
                ['Three resources', 'Deployment, service and ingress.'],
                ['Kept true', 'If a container dies, another starts.'],
              ],
              links: [
                [
                  'Read the orchestrator',
                  'https://github.com/ayushitachi/Droplet/blob/main/orchestrator-simple/src/index.ts',
                ],
              ],
            },
          },
          {
            name: 'Module Federation',
            story: {
              tale: 'Lumi is a joiner. From up here you would say these are separate trees, each with its own weather and its own birds. Lumi takes visitors down through the snow and shows them the root. There is one. What a tree needs that its neighbour already has, it borrows from below, and nobody up here ever sees it happen.',
              work: 'I split the PocketPills front end into separate apps for Blogs, Drugs and Landing, joined with Module Federation. Each can be built and released by itself. In the browser they load parts from one another while the page runs, and they can share a library instead of each bringing its own copy. Turborepo keeps them in one repository, and skips any build whose files haven’t changed. A visitor sees one site.',
              steps: [
                ['Blogs', 'An app of its own.'],
                ['Drugs', 'Another, with 26K+ pages.'],
                ['Landing', 'And a third.'],
                ['One site', 'Joined while the page runs.'],
              ],
            },
          },
          {
            name: 'Turborepo',
            text: 'Builds the PocketPills micro frontends, beside Module Federation.',
          },
          {
            name: 'Vercel',
            story: {
              tale: 'The last tree stands where the forest stops, and its outermost branches hang over the road. Travellers used to walk all the way in to ask the way, only to be sent back out to where they started. Now someone sits on the farthest branch with a lamp, and most people are pointed on before they have shaken the snow from their boots.',
              work: 'The edge is that farthest branch: servers close to the visitor, which see a request before the app does. At PocketPills I optimised the routing between the Vercel edge and Next.js, and that cut what the infrastructure costs. I also designed an API gateway that keeps business routes and internal routes apart, so that what is meant for partners and what is meant for us never share a door.',
              steps: [
                ['A request', 'Arrives near the visitor.'],
                ['Vercel edge', 'Sees it before the app does.'],
                ['Next.js', 'Gets it by a shorter way.'],
                ['Lower cost', 'For the same pages.'],
              ],
            },
          },
        ],
      },
      {
        key: 'measurement',
        name: 'Measurement',
        kind: 'Where it is spring',
        lat: -20,
        lon: -28,
        size: 0.34,
        tint: '#e4f08a',
        folk: [
          {
            name: 'Taimi',
            role: 'counter',
          },
          {
            name: 'Ilmari',
            role: 'instrument mender',
          },
        ],
        lead: 'Knowing what happened, and why. The light in the roots is one click, and here it is counted before it is gone.',
        spots: [
          {
            name: 'Tag Manager',
            story: {
              tale: 'It is always the first week of spring here, and petals come down all day. Taimi counts them. For years they fell and that was all, and when people asked Taimi how the spring had been, there was nothing to say but that it was pretty. Now every petal is caught in the same net, once, on its way to the ground.',
              work: 'Google Tag Manager is that net. The site says what happened, once and in one format, by putting an event on a list called the data layer. Tag Manager watches that list and decides who needs to hear about it. Marketing can add or change a tag without waiting for a release, and the code of the site stays clean. It is one half of the tracking architecture I designed at PocketPills.',
              steps: [
                ['Something happens', 'A click, a view, a sign-up.'],
                ['The data layer', 'Says so once, in one format.'],
                ['Tag Manager', 'Decides who needs to know.'],
                ['Many tools', 'Hear the same story.'],
              ],
            },
          },
          {
            name: 'Mixpanel',
            story: {
              tale: 'Ilmari mends instruments, and trusts none of them until they have been opened. Hand Ilmari a counter and you won’t be told the count. You will be asked who was counted, and whether the one who came in the morning might be the one who came back at dusk. It is a slow way to start a conversation, but Ilmari’s numbers hold.',
              work: 'Mixpanel is the other half of that architecture. It keeps events by person, which turns a pile of clicks into a path you can follow. The hard part is knowing who someone is. A visitor is a stranger at first and has a name after signing in, and the two have to be joined. I know how the Mixpanel SDK does that well enough to have found a bug in it. That story is told on Afrek, at the Fault Line.',
              steps: [
                ['A stranger', 'Known only by a random ID.'],
                ['Signs in', 'Now there is a name.'],
                ['Joined', 'Both halves belong to one person.'],
                ['A whole path', 'From the first visit to the result.'],
              ],
            },
          },
        ],
      },
    ],
  },
  {
    key: 'srishti',
    name: 'Srishti',
    topic: 'Projects',
    word: 'Sanskrit, सृष्टि: creation',
    color: '#63d8e6',
    lead: 'An ocean world. Everything new here begins as a drop at the bottom of the abyss, and rises. The things I make for myself come up the same way.',
    custom: {
      word: 'Diya',
      means: 'Hindi: a small oil lamp',
      text: 'When something new is made, people set a lamp on the water for it. The sea is never dark.',
    },
    places: [
      {
        key: 'droplet',
        name: 'Droplet',
        kind: 'The great atoll',
        lat: 10,
        lon: -20,
        size: 0.44,
        tint: '#7ff0ff',
        folk: [
          { name: 'Meera', role: 'boat builder', at: 0 },
          { name: 'Nila', role: 'net mender', at: 1 },
          { name: 'Kavi', role: 'night sailor', at: 2 },
          { name: 'Tara', role: 'lamp seller', at: 3 },
        ],
        lead: 'Four great drops hang over the edge of the abyss, and together they tell one story. It is about Droplet, the cloud IDE I built: open a browser tab, and you have a computer of your own to write code on. Sail round them in order to follow one workspace from the moment someone asks for it.',
        spots: [
          {
            name: 'Your own machine',
            story: {
              tale: 'Meera has built boats on this water for a lifetime, and every one was made for a single sailor. The house in this drop follows the same rule. When someone needs a place to work, nobody is asked to move over. A new drop rises out of the abyss with one house in it, and that house is theirs.',
              work: 'That is how a Droplet workspace begins. You pick a language and a name. A Node.js service I called the orchestrator copies the starter files into storage under that name, fills in a template, and asks Kubernetes for three things: a deployment, a service and an ingress. You get a container that nobody else is in, with half a CPU and 500 MB set aside for it and room to grow to a whole CPU and 1 GB. If your workspace is already up, it skips all of that and lets you straight in.',
              steps: [
                ['Your browser', 'Sends a language and a name.'],
                ['Orchestrator', 'Copies the starter files and fills in the template. Node.js and Express.'],
                ['Kubernetes', 'Creates the deployment, the service and the ingress.'],
                ['Your own container', 'Up to 1 CPU and 1 GB, for one workspace.'],
              ],
              links: [
                [
                  'Read the orchestrator',
                  'https://github.com/ayushitachi/Droplet/blob/main/orchestrator-simple/src/index.ts',
                ],
              ],
            },
          },
          {
            name: 'Editor and terminal',
            story: {
              tale: 'In the second drop stands a frame as tall as a gate, strung with lines of light. Nila mends nets, and reads the frame the way a net is read: touch a line at this end, and something moves at the other. What matters is the cord between the two. If it holds, distance stops counting.',
              work: 'In a browser IDE, your keyboard and your computer are in different places, and one WebSocket is the cord between them. The terminal on your screen is Xterm. Behind it, node-pty runs a real bash shell inside your container, so every key goes out and every character of output comes back. The same connection fetches your files, one folder at a time. The editor is Monaco, the one inside VS Code. It waits until you have stopped typing for half a second, then saves to your container and to storage.',
              steps: [
                ['Monaco and Xterm', 'The editor and the terminal, in a React app.'],
                ['One WebSocket', 'Carries keys, output, folders and saves. Socket.IO.'],
                ['A real bash shell', 'Runs in your container, through node-pty.'],
                ['Saved to storage', 'Half a second after you stop typing.'],
              ],
              links: [
                ['Read the connection', 'https://github.com/ayushitachi/Droplet/blob/main/runner/src/ws.ts'],
                ['Read the terminal', 'https://github.com/ayushitachi/Droplet/blob/main/runner/src/pty.ts'],
              ],
            },
          },
          {
            name: 'Close the tab',
            story: {
              tale: 'Kavi sails at night, and steers by the windmill in the third drop. Go as far as you like, Kavi says, and the wheel is still turning when you come home. But an old sailor also knows what it costs to keep a wheel turning for someone who has gone for good, and that a house can be taken down as long as the chest inside it is kept.',
              work: 'When you close the tab, Droplet doesn’t stop your work at once. Your server keeps running, and a two-minute clock starts. Come back in time and you carry on where you were. If you don’t, the container asks Kubernetes to delete its own deployment, service and ingress, so nothing is left running for nobody. Your code is safe, because everything you saved in the editor is already in storage. The next time you open that workspace, a new container starts and fetches it all before you see the first file.',
              steps: [
                ['The tab closes', 'Your server keeps running.'],
                ['Two minutes', 'Come back in time, and nothing has changed.'],
                ['Container removed', 'It deletes its own resources in Kubernetes.'],
                ['Code comes back', 'The next container fetches it from storage.'],
              ],
              links: [['Read the clean-up', 'https://github.com/ayushitachi/Droplet/blob/main/runner/src/kube.ts']],
            },
          },
          {
            name: 'Public address',
            story: {
              tale: 'Tara sells lamps, and says that a light nobody can find is only half a light. So the last drop holds a lighthouse, with a signpost at its foot. Every house on this sea is given a name of its own, and whoever knows the name can sail straight to the door.',
              work: 'Every workspace gets two addresses that start with its own name. One carries the editor’s connection, and leads to port 3001 in your container. The other leads to port 3000, where your own app runs, so whatever you serve there is on the web over HTTPS as soon as it starts. Both are rules in the ingress that was made in the first drop, and nginx uses the name to send each visitor to the right container. The preview beside the editor is that same public page, so what you see is what your friends see.',
              steps: [
                ['A friend’s browser', 'Opens the address of your workspace.'],
                ['nginx ingress', 'Reads the name and handles HTTPS.'],
                ['Your service', 'Passes it on inside the cluster.'],
                ['Your app, port 3000', 'Answers, live.'],
              ],
              links: [
                [
                  'Read the preview',
                  'https://github.com/ayushitachi/Droplet/blob/main/frontend/src/components/Output.tsx',
                ],
              ],
            },
          },
        ],
        links: [['View Droplet on GitHub', 'https://github.com/ayushitachi/Droplet']],
      },
      {
        key: 'thissystem',
        name: 'This system',
        kind: 'The new island',
        lat: -14,
        lon: 32,
        size: 0.26,
        tint: '#ffe0a0',
        folk: [
          { name: 'Isha', role: 'tide reader', at: 0 },
          { name: 'Roshan', role: 'lamp lighter', at: 1 },
          { name: 'Dev', role: 'mapmaker', at: 2 },
        ],
        lead: 'The page you are flying through is a project too. Three heavy worlds float here and bend the sea under them, and each one holds a part of how it works: the pull, the light and the land.',
        spots: [
          {
            name: 'Gravity',
            story: {
              tale: 'The sea dips under a heavy world. Bring your ship close and it slides that way by itself, with no hand on the wheel. Isha reads tides by that dip, and says that nothing out here is told where to go. It only feels what pulls on it.',
              work: 'That is true of the whole system you flew in through. No path is drawn in advance. A planet, a moon or a comet only knows where it is, how fast it is moving and what is pulling on it. A leapfrog integrator turns that into motion, in steps of at most a fiftieth of a second. It keeps orbits stable, and it also runs backwards, so the living timeline can turn the planets back. Sizes and distances are squeezed to fit a screen, but the motion isn’t faked. Go back to the whole system, turn up the Sun’s gravity, and watch it steal some of the moons.',
              steps: [
                ['Add up the pull', 'From the Sun and every planet.'],
                ['Half a push', 'Change the speed by half a step.'],
                ['Move', 'A whole step at that speed.'],
                ['Push again', 'The other half, with the pull at the new place.'],
              ],
              links: [
                ['Read the physics', 'https://github.com/ayushitachi/solar-resume/blob/main/src/engine/physics.ts'],
              ],
            },
          },
          {
            name: 'Light',
            story: {
              tale: 'The second world wears a ring of light, and Roshan rows out to look after it. A lamp lighter learns early that light goes straight from the lamp to the eye. Then Roshan heard about Nola, the black hole at the edge of the system, where it doesn’t.',
              work: 'The black hole here isn’t a picture. For every pixel it covers, the graphics card follows one ray of light and bends it a little at each step, up to 190 steps on a computer, with a simplified Schwarzschild model. A ray that falls in stays black. One that crosses the hot disc picks up its colour, which is brighter and bluer where the gas is coming toward you. One that gets away shows the stars behind, moved from where they should be. That is why you can see the far side of the disc over the top of the hole.',
              steps: [
                ['One ray for a pixel', 'It starts at your eye and goes backwards.'],
                ['Bend it, step by step', 'More, the closer it passes.'],
                ['Cross the hot disc', 'And take on its colour.'],
                ['Black, or stars', 'It fell in, or it got away.'],
              ],
              links: [
                ['Read the shader', 'https://github.com/ayushitachi/solar-resume/blob/main/src/engine/shaders.ts'],
              ],
            },
          },
          {
            name: 'Worlds',
            story: {
              tale: 'Dev has mapped this sea for years, and has always wanted to find the picture it was copied from. There isn’t one. The waves under your ship were never painted or filmed. They are worked out again for every moment you are here.',
              work: 'Every landscape in this system is made by code, and none of them is a photo. This sea is seven waves added together. The graphics card does that sum to draw the water, and the same sum runs in TypeScript to float the boats, so your ship rides the very wave you see. A scene like this is a lot to ask of a laptop, so the heavy work of landing is cut into slices and spread over many frames. If frames still come late, the page lowers its drawing resolution until they don’t.',
              steps: [
                ['Seven waves', 'One sum gives the height of the sea.'],
                ['The shader', 'Uses it to draw the water.'],
                ['TypeScript', 'Uses it to float every boat.'],
                ['Keep it smooth', 'Late frames lower the resolution.'],
              ],
              links: [['Read the sea', 'https://github.com/ayushitachi/solar-resume/blob/main/src/engine/ocean.ts']],
            },
          },
        ],
      },
    ],
  },
  {
    key: 'afrek',
    name: 'Afrek',
    topic: 'Achievements',
    word: 'Icelandic: achievement',
    color: '#ff9d5c',
    lead: 'A desert, because each of these began with nothing on the map.',
    custom: {
      word: 'Varða',
      means: 'Icelandic: a pile of stones that marks the way',
      text: 'Whoever finds a path adds a stone, so the next traveller does not have to find it again.',
    },
    hero: true,
    stats: [['$1M', 'a month in ad spend runs on the tracking architecture I built']],
    places: [
      {
        key: 'signals',
        name: 'Signal Desert',
        kind: '$1M a month, measured',
        lat: 14,
        lon: -22,
        size: 0.5,
        tint: '#ffb070',
        title: '$1M a month, finally visible',
        folk: [
          {
            name: 'Sigrún',
            role: 'caravan leader',
          },
          {
            name: 'Björn',
            role: 'signal watcher',
          },
          {
            name: 'Katla',
            role: 'stone keeper',
          },
        ],
        lead: 'The ads were running with no way to see what they did. I designed the tracking from scratch. Each pulse is a click on its way through it.',
        spots: [
          {
            name: 'Ad click',
            story: {
              tale: 'A caravan leader called Sigrún used to bring goods worth a million dollars across this sand every month. They left at dawn, went over the first dune, and that was the last anyone could say. Some of it surely arrived. Sigrún couldn’t tell you which road had been the good one, only what the camels had cost. So one evening, instead of buying more camels, Sigrún asked for a tower.',
              work: 'PocketPills spends about $1M a month on ads, and someone has to be able to say what came of it. I designed the tracking architecture from scratch, and it begins here, with the click. Someone who arrives from an ad usually brings a few words in the address that say which campaign sent them. On the next page those words are gone, so the first job is to catch them.',
              steps: [
                ['An ad', 'Part of about $1M a month.'],
                ['A click', 'Someone chose to come.'],
                ['The address', 'Says which campaign sent them.'],
                ['Caught', 'Before the page moves on.'],
              ],
            },
          },
          {
            name: 'Tag Manager',
            story: {
              tale: 'Björn watches from the second tower. A light comes in from the first, and it is Björn’s work to say what it was and pass it on, once, in words the next tower will understand. It sounds simple. But there were seven different names for the same light when Björn started, and the first thing built up here was not a lamp. It was a list of names.',
              work: 'The middle of the architecture is Google Tag Manager. The site reports each event to it, and it passes the event on to the tools that need it. Designing something like this is mostly a matter of agreement: what counts as an event, what it is called, and what always travels with it. Once those are settled, the same few events can answer questions that nobody had thought of when they were set up.',
              steps: [
                ['Event', 'Something a person did.'],
                ['One name', 'The same everywhere.'],
                ['Campaign', 'Travels with it.'],
                ['Passed on', 'To every tool that needs it.'],
              ],
            },
          },
          {
            name: 'Mixpanel',
            story: {
              tale: 'The third tower is the tallest, and Katla keeps it. From up here the lights in the sand stop being lights. They become people: this one crossed twice before staying, that one turned back at the well. Katla adds a stone to the pile for each road that led somewhere. The pile is how the next caravan chooses.',
              work: 'The trail ends in Mixpanel, which ties each event to a person. Now a click can be followed past the first page to what it led to, and a campaign can be judged by results and not by clicks. The architecture supports about $1M a month in ad spend. You will never see it on the site, and that is how it should be.',
              steps: [
                ['Every event', 'In the order it happened.'],
                ['One person', 'Even across many visits.'],
                ['What it led to', 'Not only where it began.'],
                ['Where to spend', 'Decided by results.'],
              ],
            },
          },
        ],
      },
      {
        key: 'crossing',
        name: 'The Crossing',
        kind: 'One person, every sign-in',
        lat: -18,
        lon: 6,
        size: 0.34,
        tint: '#ffd08a',
        title: 'One person, however they sign in',
        folk: [
          {
            name: 'Freyja',
            at: 1,
            role: 'name keeper',
          },
          {
            name: 'Ari',
            at: 0,
            role: 'gate rider',
          },
        ],
        lead: 'Someone who signs up with email today and Facebook tomorrow is still one person.',
        spots: [
          {
            name: 'Facebook sign-in',
            story: {
              tale: 'Ari rides out to meet people at the gate. For a long time there was one road in, and those who knew another had to turn round. When the second road was opened, some worried that it would bring a different kind of traveller. Ari has met them all, and says that they are the same people. They only had a shorter way to come.',
              work: 'I added Facebook single sign-on at PocketPills, beside the ways in that were already there. With single sign-on the site never sees a password. It sends you to Facebook, Facebook asks whether you agree, and you come back with a short-lived proof of who you are. The button is the small part. The real question is what to do when that proof belongs to someone who already has an account.',
              steps: [
                ['Press the button', 'No new password to remember.'],
                ['Facebook asks', 'And you agree.'],
                ['A proof', 'Comes back with you.'],
                ['Do we know you?', 'The next tower answers that.'],
              ],
            },
          },
          {
            name: 'One account',
            story: {
              tale: 'Two travellers came in from the desert on the same night, by different roads, and gave the same name at the fire. Freyja keeps the names. Freyja asked each of them one question, listened, and struck one line from the book. There had only ever been one traveller. After that night, the two paths in the sand were made to meet here.',
              work: 'Someone who signs up with an email today and with Facebook tomorrow is still one person. Left alone, a system makes them two, each with half a history. I built account merging across every login and sign-up method at PocketPills, so that whichever way you come in, you arrive at the same account. Look at the light in the sand as you leave. Two paths run in, and one runs on.',
              steps: [
                ['Email today', 'One way in.'],
                ['Facebook next', 'Another way in.'],
                ['A match', 'Both belong to one person.'],
                ['One account', 'With one history.'],
              ],
            },
          },
        ],
      },
      {
        key: 'fault',
        name: 'The Fault Line',
        kind: 'A bug found in Mixpanel',
        lat: 12,
        lon: 38,
        size: 0.32,
        tint: '#ff8f70',
        title: 'The fault was in the tool',
        folk: [
          {
            name: 'Hekla',
            role: 'crack walker',
          },
          {
            name: 'Jökull',
            role: 'messenger',
          },
        ],
        lead: 'The numbers did not add up, so I kept digging until I was below our own code.',
        spots: [
          {
            name: 'The crack',
            story: {
              tale: 'Everyone in the camp agreed that Hekla had counted wrong. The numbers didn’t add up, and Hekla was the one who had written them down. So Hekla counted again, and then put the book away and walked, looking at the ground. On the third day the ground opened. It hadn’t been the counting. The crack ran under all of it.',
              heading: 'How I found it',
              work: 'When numbers go wrong, the mistake is nearly always in your own code, and that is the first place anyone looks. This one wasn’t. I found it a layer further down, inside the Mixpanel SDK that the code was standing on. The fault was in identity stitching, the step that joins what someone did as a stranger to what they do once they have signed in. When that goes wrong, one person can be counted as two.',
              steps: [
                ['Odd numbers', 'They didn’t add up.'],
                ['Our own code', 'The first place anyone looks.'],
                ['The SDK', 'The next place down.'],
                ['The bug', 'In how identities are joined.'],
              ],
            },
          },
          {
            name: 'The report',
            story: {
              tale: 'Jökull carried the news. A messenger learns to bring more than the news, because people who hear that their floor is cracked will first want to know who you are. So Jökull brought a stone from each side of the gap, and a drawing of how they had fitted. Nobody argued. They only asked which way to the place.',
              heading: 'What I did',
              work: 'I reported the bug to Mixpanel and discussed it directly with their team. It would have been quicker to work around it and say nothing. But a library is ground that a lot of people stand on, and a workaround only helps the one who wrote it.',
              steps: [
                ['Pin it down', 'What goes wrong, and when.'],
                ['Report it', 'To the people who can fix it.'],
                ['Talk it through', 'Directly with their team.'],
                ['Better ground', 'For everyone who uses it.'],
              ],
            },
          },
        ],
      },
    ],
  },
  {
    key: 'yachay',
    name: 'Yachay',
    topic: 'Education',
    word: 'Quechua: to learn, to know',
    color: '#b9d6ff',
    lead: 'A mountain above the clouds, in four great steps. Each step is a year of study, and work began on the third.',
    custom: {
      word: 'Khipu',
      means: 'Quechua: a knot, and the knotted cords that kept records',
      text: 'What is learned here is tied into a cord. Runners carry it to whoever needs it next.',
    },
    places: [
      {
        key: 'medicaps',
        name: 'Medicaps University',
        kind: 'The observatory',
        lat: 6,
        lon: 8,
        size: 0.5,
        tint: '#a8e8ff',
        folk: [
          { name: 'Illari', role: 'cord keeper' },
          {
            name: 'Wayra',
            role: 'runner',
          },
        ],
        lead: 'Bachelor’s in Computer Science, October 2020 to August 2024.',
        stats: [['8.54', 'CGPA']],
        spots: [
          {
            name: 'Computer Science',
            story: {
              tale: 'Illari keeps the cord. It runs from the lowest step to the observatory, and there is a knot in it for everything that was learned on the way up. People arrive wanting to see only the last one. Illari makes them start at the bottom with the cord in their hands. A knot tells you very little, Illari says, until you have felt how far it is from the one before.',
              heading: 'What it stands for',
              work: 'I studied Computer Science at Medicaps University from October 2020 to August 2024, and finished with a CGPA of 8.54. The mountain has four steps because the degree had four years. Each of them holds up the one above. Frameworks come and go on the surface, but they all stand on the same few ideas, and this is where I learned those.',
              steps: [
                ['First year', 'From October 2020.'],
                ['Second year', 'One step up.'],
                ['Third year', 'Work begins, too.'],
                ['Fourth year', 'August 2024, with 8.54.'],
              ],
            },
          },
          {
            name: 'First light',
            story: {
              tale: 'Wayra is a runner. In the third year, Wayra came up the stair with news from the other peak: they had a lamp there and nobody to light it. There was no bridge yet. Anyone sensible would have finished climbing first. A rope was thrown across that same week, and for a year there were two fires to look after, one on each side of the gap.',
              heading: 'What it stands for',
              work: 'I started at FeedAnts in June 2023, a year before I graduated, as a full-stack developer trainee working remotely. For more than a year I was doing both at once, and the two ended in the same month. The bridge leaves from the third step because that is when it happened.',
              steps: [
                ['Third year', 'Still studying.'],
                ['June 2023', 'FeedAnts, remote.'],
                ['Both at once', 'For more than a year.'],
                ['August 2024', 'Both come to an end.'],
              ],
            },
          },
        ],
      },
    ],
  },
  {
    key: 'korero',
    name: 'Kōrero',
    topic: 'Contact',
    word: 'Māori: to talk, a conversation',
    color: '#f2c9b8',
    lead: 'A still sea in a cave full of glow-worms, with three lighthouses, always lit. Pick the one you like to talk through.',
    custom: {
      word: 'Manaakitanga',
      means: 'Māori: hospitality, looking after your guests',
      text: 'There is a fire at the foot of every light, and a place kept beside it for whoever lands.',
    },
    links: [
      ['Email Ayush', 'mailto:ayushc010@gmail.com'],
      ['LinkedIn', 'https://www.linkedin.com/in/ayush-choudhary-779a6b21b/'],
      ['GitHub', 'https://github.com/ayushitachi'],
    ],
    places: [
      {
        key: 'email',
        name: 'Email',
        kind: 'Lighthouse',
        lat: 14,
        lon: -28,
        size: 0.3,
        tint: '#ffd9a0',
        folk: [
          {
            name: 'Aroha',
            role: 'keeper of the first light',
          },
        ],
        lead: 'The quickest way to reach me.',
        spots: [
          {
            name: 'The first light',
            story: {
              tale: 'Aroha has kept this light for so long that boats steer by it without being told. There is always a fire at its foot, and one more seat than there are people. No one is asked their business before they have sat down. Most of them begin by apologising for the hour, and Aroha tells them what every keeper here says: the lamp is lit so that you will come.',
              heading: 'What to write about',
              work: 'This light is my inbox, and it is the quickest way to reach me. Write about work, ask about anything you saw on these worlds, or tell me if something here is broken. A line or two is plenty. If you would rather talk about jazz, or about whether that black hole is right, that is a good letter too.',
              steps: [
                ['Work', 'A role, or a project.'],
                ['A question', 'About anything you saw here.'],
                ['A mistake', 'If something here is broken.'],
                ['Or music', 'Jazz is always a good start.'],
              ],
              links: [['Email Ayush', 'mailto:ayushc010@gmail.com']],
            },
          },
        ],
        links: [['Email Ayush', 'mailto:ayushc010@gmail.com']],
      },
      {
        key: 'linkedin',
        name: 'LinkedIn',
        kind: 'Lighthouse',
        lat: -14,
        lon: 4,
        size: 0.3,
        tint: '#9fd0ff',
        folk: [{ name: 'Tama', role: 'boat pilot' }],
        lead: 'For work, and for people we both know.',
        spots: [
          {
            name: 'The blue light',
            story: {
              tale: 'Tama is a pilot, and brings boats in through the columns in the dark. What Tama looks at first is not the boat but its wake, because that is the honest part. It shows where someone set out from, where they turned, and how long they held a straight line. Then Tama nods, and asks the other question: and where to next?',
              heading: 'The way so far',
              work: 'This is my wake. I started a Computer Science degree in October 2020, joined FeedAnts in June 2023 while I was still studying, and moved to PocketPills in September 2024, where I work now. LinkedIn has the longer version, along with the people we may both know. If you have come about work, this is a good place to say so.',
              steps: [
                ['Medicaps', 'Computer Science, from 2020.'],
                ['FeedAnts', 'Full stack, from June 2023.'],
                ['PocketPills', 'From September 2024.'],
                ['Next', 'You tell me.'],
              ],
              links: [['Open LinkedIn', 'https://www.linkedin.com/in/ayush-choudhary-779a6b21b/']],
            },
          },
        ],
        links: [['Open LinkedIn', 'https://www.linkedin.com/in/ayush-choudhary-779a6b21b/']],
      },
      {
        key: 'github',
        name: 'GitHub',
        kind: 'Lighthouse',
        lat: 16,
        lon: 34,
        size: 0.3,
        tint: '#ffb3c0',
        folk: [{ name: 'Maia', role: 'storyteller' }],
        lead: 'Where the code is.',
        spots: [
          {
            name: 'The red light',
            story: {
              tale: 'Maia tells stories, and gives every one of them away. Most keepers of tales will tell you how it ends. Maia hands you the pages, with the crossings-out still on them, and lets you find the place where the teller changed their mind. It is a risk, Maia admits. But no one who has read the pages has ever asked whether the story was true.',
              heading: 'What you can read',
              work: 'My code is public, so you can check what these worlds have told you. This whole system is one repository: the gravity, the seas, the people, and this cave. Droplet is another, with the orchestrator that starts a workspace and the runner that lives inside it. If you only read one file, read the physics. It is short, and everything in the sky obeys it.',
              steps: [
                ['This system', 'Every world, made by code.'],
                ['Its physics', 'The best file to begin with.'],
                ['Droplet', 'A computer in a browser tab.'],
                ['Its runner', 'The part inside your container.'],
              ],
              links: [
                ['Open GitHub', 'https://github.com/ayushitachi'],
                ['Read the physics', 'https://github.com/ayushitachi/solar-resume/blob/main/src/engine/physics.ts'],
                ['Read the runner', 'https://github.com/ayushitachi/Droplet/blob/main/runner/src/ws.ts'],
              ],
            },
          },
        ],
        links: [['Open GitHub', 'https://github.com/ayushitachi']],
      },
    ],
  },
  {
    key: 'gate',
    name: 'Setu',
    topic: 'Wormhole gate',
    word: 'Sanskrit, सेतु: bridge',
    color: '#9fc4ff',
    lead: 'A ring with six cells in it. Fill them all and it opens a wormhole to a second system, with three more worlds to explore.',
    points: [
      'General relativity allows wormholes, but nobody has ever seen one. Holding one open would take a kind of matter that may not exist.',
      'So the fuel here is made up. The way the opening bends the stars around it is only drawn to look right.',
    ],
  },
  {
    key: 'hole',
    name: 'Nola',
    topic: 'How it works',
    word: 'Basque: how',
    color: '#ffd9a0',
    lead: 'Everything that drifts here follows real gravity. Only ships have engines. Sizes and distances are compressed so they fit on a screen.',
    points: [
      'The black hole bends light with a simplified Schwarzschild model.',
      'Your ship feels the same gravity. The worlds pull harder on it than their real share, so a close pass bends your path.',
      'Near the black hole the pull on your ship follows the Paczyński–Wiita formula, a common stand-in for general relativity. It climbs without limit toward the edge, and inside a certain distance no engine can win.',
      'All six worlds, and every landscape on them, are drawn by code.',
      'Pictures of the Sun, the moons and the stars: Solar System Scope, CC BY 4.0, adapted, based on NASA imagery.',
      'Music written for this page and played by code. Piano: Salamander Grand Piano by Alexander Holm. Cellos, basses and brass: tonejs-instruments, collected by N. Brosowsky. Both CC BY 3.0. The voices and drums are made by code.',
      'The customs are real. The people in the stories are invented, but everything told about the work is true.',
      'Built with three.js and Anime.js.',
    ],
    links: [
      ['See the original pictures', 'https://www.solarsystemscope.com/textures/'],
      ['Read the CC BY 4.0 licence', 'https://creativecommons.org/licenses/by/4.0/'],
    ],
  },
];
