// Every world, every place and every word on the page. Edit here; nothing else needs to change.
// lat and lon put a place on its globe. "spots" are the landmarks you can fly between on the ground.
// "custom" is a real custom from the culture the world is named after. "folk" are invented locals; what they say about the work is true.
// "at" is the landmark a local stands beside, counted from 0.
// A landmark can have a "story": a tale from its world, then the real work it stands for. Srishti has them, and there the
// locals keep the stories instead of saying a line of their own. Check every fact in "work" and "steps" against the code.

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
            says: 'This used to be one enormous rock. Now Blogs, Drugs and Landing each float on their own, and still fly in step.',
          },
          {
            name: 'Hana',
            at: 0,
            role: 'gardener',
            says: 'We moved the whole garden from Angular to Next.js, with 100K+ people walking through it every day.',
          },
          {
            name: 'Sora',
            at: 2,
            role: 'guide',
            says: 'Five falls, five ways in: B2B, Pass, Regular, Partial and Drug Partner. I just point people to the right one.',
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
          },
          {
            name: 'Micro frontends',
            text: 'Split Blogs, Drugs and Landing into separate apps with Module Federation and Turborepo.',
          },
          {
            name: 'Sign-up hall',
            text: 'Built a sign-up system with five flows: B2B in four variations, Pass, Regular, Partial and Drug Partner.',
          },
          {
            name: 'Design system',
            text: 'Built the 12-column design system and UI library, with a config-driven UI on top.',
          },
          {
            name: 'Launch pages',
            text: 'Built animated GSAP landing pages for the Novo Nordisk (Ozempic) partnership.',
          },
          {
            name: 'The edge',
            text: 'Moved routing to the Vercel edge, which cut its cost, and built the blog service on Strapi and GraphQL.',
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
            role: 'boat hand',
            says: 'We used to haul each film across whole. Now we carry it in small pieces, and nobody waits.',
          },
          {
            name: 'Umi',
            role: 'harbour master',
            says: 'Half as many ships fail to dock since Docker and CI/CD came to the harbour.',
          },
        ],
        lead: 'Full-stack developer trainee, remote, June 2023 to August 2024.',
        stats: [
          ['70%', 'less video load time'],
          ['60%', 'faster site'],
        ],
        spots: [
          { name: 'Streaming', text: 'Moved video to HLS streaming, which cut load time by 70%.' },
          { name: 'Uploads', text: 'Compressed files and sent them in chunks, which halved upload time.' },
          { name: 'Shipping', text: 'Set up Docker and CI/CD, which halved deployment failures.' },
          { name: 'Community', text: 'Built nested comments, Google and Apple sign-in, and full account deletion.' },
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
            says: 'That one is TypeScript. It is stubborn while it grows, and then it holds everything up.',
          },
          {
            name: 'Eero',
            at: 3,
            role: 'guide',
            says: 'Ayush knows Angular from both sides: living in it, and moving a whole valley out of it.',
          },
        ],
        lead: 'Everything a person sees and touches. Follow the light along the roots: that is a page, passing every tree it needs on its way to someone’s screen.',
        spots: [
          {
            name: 'Next.js',
            text: 'Moved PocketPills to it, with static, server and partial prerendering where each fits.',
          },
          { name: 'React', text: 'Built the Droplet editor with it.' },
          { name: 'TypeScript' },
          { name: 'Angular', text: 'The framework I moved PocketPills away from, so I know both sides.' },
          { name: 'Redux' },
          { name: 'GSAP', text: 'Animated the Novo Nordisk (Ozempic) landing pages.' },
          { name: 'HTML and CSS', text: 'Built a 12-column design system.' },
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
            says: 'Put your ear to the bark of Node.js. Those are the live terminals in Droplet, still talking.',
          },
          {
            name: 'Onni',
            at: 2,
            role: 'sorter',
            says: 'Blog stories arrive from Strapi in every shape. GraphQL sends them on in one.',
          },
        ],
        lead: 'What answers when the interface asks. The light in these roots is a question, on its way to whoever knows the answer.',
        spots: [
          { name: 'Node.js', text: 'Runs the live terminals in Droplet.' },
          { name: 'Express' },
          { name: 'GraphQL', text: 'Normalised blog content coming from Strapi.' },
          { name: 'MongoDB' },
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
            says: 'Every workspace gets its own box, so one mess never becomes two.',
          },
          {
            name: 'Lumi',
            at: 2,
            role: 'joiner',
            says: 'Module Federation. Separate trees above the snow, and one root below it.',
          },
        ],
        lead: 'How the work gets built, split and shipped. Nothing here stops for the snow: the light in the roots is a release, going out.',
        spots: [
          { name: 'Docker', text: 'Isolates every Droplet workspace, and halved deployment failures at FeedAnts.' },
          { name: 'Kubernetes', text: 'Runs the Droplet workspaces.' },
          { name: 'Module Federation', text: 'Joins the PocketPills micro frontends.' },
          { name: 'Turborepo' },
          { name: 'Vercel', text: 'Moved routing to the edge to cut its cost.' },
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
            says: 'Clicks used to fall like petals, and nobody counted them. Now each one leaves a mark.',
          },
          {
            name: 'Ilmari',
            role: 'instrument mender',
            says: 'Ayush once found a crack inside the instrument itself. Ask on Afrek about the Fault Line.',
          },
        ],
        lead: 'Knowing what happened, and why. The light in the roots is one click, and here it is counted before it is gone.',
        spots: [
          { name: 'Tag Manager', text: 'One half of the tracking architecture I designed from scratch.' },
          { name: 'Mixpanel', text: 'The other half. I know its SDK well enough to have found a bug in it.' },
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
            says: 'A million dollars a month crossed this sand, and nobody could say where it went. Then the towers went up.',
          },
          {
            name: 'Björn',
            role: 'signal watcher',
            says: 'See the light running through the sand? That is one click, on its way to Mixpanel.',
          },
          {
            name: 'Katla',
            role: 'stone keeper',
            says: 'There was no path here at all. Ayush designed it from scratch.',
          },
        ],
        lead: 'The ads were running with no way to see what they did. I designed the tracking from scratch. Each pulse is a click on its way through it.',
        spots: [
          { name: 'Ad click', text: 'Every dollar starts here. Before this, the trail also ended here.' },
          { name: 'Tag Manager', text: 'Google Tag Manager catches the click and the campaign behind it.' },
          { name: 'Mixpanel', text: 'Mixpanel ties it to a person, so spend can be followed to a result.' },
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
            says: 'Two travellers came by two roads and turned out to be the same person. Now we greet them once.',
          },
          {
            name: 'Ari',
            at: 0,
            role: 'gate rider',
            says: 'Email, Facebook, it makes no difference here. One traveller, one name.',
          },
        ],
        lead: 'Someone who signs up with email today and Facebook tomorrow is still one person.',
        spots: [
          { name: 'Facebook sign-in', text: 'Added Facebook single sign-on beside the existing ways in.' },
          {
            name: 'One account',
            text: 'Merged accounts across every login and sign-up method, so no one ends up as two people.',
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
            says: 'Everyone said the numbers were our mistake. The crack was in the tool, underneath us.',
          },
          {
            name: 'Jökull',
            role: 'messenger',
            says: 'I carried the report to Mixpanel. It was a good day to be a messenger.',
          },
        ],
        lead: 'The numbers did not add up, so I kept digging until I was below our own code.',
        spots: [
          { name: 'The crack', text: 'Found a bug in how the Mixpanel SDK stitches identities together.' },
          { name: 'The report', text: 'Raised it with Mixpanel.' },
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
          { name: 'Illari', role: 'cord keeper', says: 'This cord is four years long. The last knot says 8.54.' },
          {
            name: 'Wayra',
            role: 'runner',
            says: 'In June 2023 I ran past with news from FeedAnts. Ayush was still studying, and went anyway.',
          },
        ],
        lead: 'Bachelor’s in Computer Science, October 2020 to August 2024.',
        stats: [['8.54', 'CGPA']],
        spots: [
          { name: 'Computer Science', text: 'Four years, from October 2020 to August 2024.' },
          { name: 'First light', text: 'I started at FeedAnts in June 2023, while still studying.' },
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
            says: 'Sit down, the fire is warm. Letters sent from here arrive the quickest.',
          },
        ],
        lead: 'The quickest way to reach me.',
        spots: [{ name: 'The first light' }],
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
        folk: [
          { name: 'Tama', role: 'boat pilot', says: 'Most who land here come about work. You are welcome either way.' },
        ],
        lead: 'For work, and for people we both know.',
        spots: [{ name: 'The blue light' }],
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
        folk: [
          { name: 'Maia', role: 'storyteller', says: 'Every story here is written in code. Read as many as you like.' },
        ],
        lead: 'Where the code is.',
        spots: [{ name: 'The red light' }],
        links: [['Open GitHub', 'https://github.com/ayushitachi']],
      },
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
      'The customs are real. The locals are invented, but what they say about the work is true.',
      'Built with three.js and Anime.js.',
    ],
    links: [
      ['See the original pictures', 'https://www.solarsystemscope.com/textures/'],
      ['Read the CC BY 4.0 licence', 'https://creativecommons.org/licenses/by/4.0/'],
    ],
  },
];
