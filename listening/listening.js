'use strict';
// The recommendations are editorial choices, keyed only by the recording just heard.
window.LISTENING = {
  endings: {
    'before-you-pick-up-the-phone': {
      title:'Tomorrow morning.',
      note:'Some mornings you have five minutes. Other days you can stay under the covers a little longer.',
      picks:['five-minute-morning-clarity','when-you-wake-up-already-tense','morning-clarity-deep-start'],
      next:'first-light', mornings:true
    },
    'three-minute-reset': {
      title:'Between things.',
      note:'For the few minutes after one thing ends and before the next one asks for your attention.',
      picks:['ground-into-your-body','five-minute-calm','eight-minutes-of-peace'],
      next:'still-enough-to-listen', mornings:true
    },
    'after-a-tense-conversation': {
      title:'If it comes up again.',
      note:'Sometimes you’re halfway home and the conversation starts over in your head. Keep one of these for then.',
      picks:['let-them-think','set-down-guilt','soft-place-to-land'],
      next:'three-minute-reset'
    },
    'still-enough-to-listen': {
      title:'A little more stillness.',
      note:'Follow the rise and fall of a breath, or stay with the sound for a while longer.',
      picks:['settling-back-into-the-body','the-whole-being','breath-of-stillness'],
      next:'open-space', mornings:true
    },
    'still-enough-to-sleep': {
      title:'For another night.',
      note:'You can put the phone down. These will be here when you come back.',
      picks:['when-your-mind-wont-stop-at-bedtime','drift-into-sleep'],
      next:'drift', gentle:true
    },
    'before-you-say-yes': {
      title:'Time to answer.',
      note:'When you can hear what everyone else wants, take a moment to listen for your own answer.',
      picks:['empathic-journey-what-is-yours','let-them-think','quiet-confidence'],
      next:'three-minute-reset'
    },
    'for-someone-you-love-and-miss': {
      title:'Take your time.',
      note:'You can stay here a little longer. If you’d like some music without words, I’ve left a piece for you.',
      picks:['letting-love-in','precious-life'],
      next:'warmth', gentle:true
    },
    'before-surgery': {
      title:'While you wait.',
      note:'A few quiet minutes with music, or a familiar voice when you’d like some company.',
      picks:['steady-calm','soft-place-to-land'],
      next:'open-space', gentle:true
    },
    'arriving-at-the-table': {
      title:'At your next meal.',
      note:'Before the first bite, notice the color of the food and how it smells. Start there.',
      picks:['the-pause-before-eating','eating-with-your-senses','hunger-vs-habit'],
      next:'still-enough-to-listen'
    },
    'connecting-to-abundance': {
      title:'What’s already here.',
      note:'Think of one small thing you’re glad to have today. Take that feeling with you.',
      picks:['the-abundance-practice','opening-into-abundance','open-to-receive'],
      next:'the-empowerment-practice'
    },
    'the-empowerment-practice': {
      title:'Before you begin.',
      note:'For the moment before you name your price, share your work or try something new.',
      picks:['the-pause-before-asking','tapping-into-your-creative-energy','steady-and-alive'],
      next:'before-you-say-yes'
    },
    warmth: {
      title:'Stay with the sound.',
      note:'If you liked the low, round tones in Warmth, try one of these longer pieces.',
      picks:['deep-tonal-rest','extended-stillness'], next:'afterglow'
    },
    'open-space': {
      title:'Room to wander.',
      note:'A few more unhurried pieces to keep you company while you read, draw or look out the window.',
      picks:['breath-of-stillness','spacious-rest'], next:'hover'
    },
    drift: {
      title:'On the edge of sleep.',
      note:'The next time you want the music to outlast the day, these pieces play for an hour or more.',
      picks:['drift-beyond-thought','spacious-rest'], next:'warmth', gentle:true
    },
    'sink-in': {
      title:'Lower notes.',
      note:'For an afternoon on the couch with your eyes closed and the sound turned down low.',
      picks:['deep-tonal-rest','drift-beyond-thought'], next:'drift'
    },
    hover: {
      title:'Leave the music on.',
      note:'Let these long, open tones fill the room. Come back to them whenever you like.',
      picks:['extended-stillness','breath-of-stillness'], next:'open-space'
    },
    afterglow: {
      title:'As the light fades.',
      note:'A little music for the stretch between dinner and turning out the lights.',
      picks:['deep-tonal-rest','spacious-rest'], next:'sink-in'
    },
    'first-light': {
      title:'Another morning.',
      note:'For mornings when you’d like to start with sound and leave the words for later.',
      picks:['breath-of-stillness','extended-stillness'], next:'open-space', mornings:true
    }
  },
  letters: [
    {
      when:'Right away', subject:'Before you check anything',
      track:'before-you-pick-up-the-phone',
      paragraphs:[
        'There’s a funny thing about sending you a meditation about putting down your phone. You probably had to pick it up to get here.',
        'So here’s my suggestion. Press play and let the screen go dark. You can stay right there under the covers.'
      ],
      closing:'Tomorrow’s is short enough for a morning when you’re running late.'
    },
    {
      when:'The next morning', subject:'Three minutes, even today',
      track:'three-minute-reset',
      paragraphs:[
        'Take a second to notice your hands. Are you holding the phone a little tighter than you need to?',
        'There’s a moment in this recording when I ask you to feel the shape of your hands at rest. It’s a small thing. Try it and see what happens to your shoulders.'
      ],
      closing:'Tomorrow I’ll leave a little more room for the music.'
    },
    {
      when:'The third morning', subject:'Before the first word',
      track:'still-enough-to-listen',
      paragraphs:[
        'Almost twenty seconds go by before I say anything in this one. That’s on purpose.',
        'Later, I’ll ask if you can hear your heartbeat. Sometimes it’s right there, close to your ear. If you can’t find it, just stay with your breath.'
      ],
      closing:'All three of these recordings are yours to revisit for free. If you’d like to keep going, there are more morning practices in the members’ collection.',
      invite:'Explore membership'
    },
    {
      when:'A week later', subject:'Which one stayed with you?',
      paragraphs:[
        'I’m curious. Was there a morning when you went back and played one of these again?',
        'I made Superthoughts because I wanted a little more time between the words. If I ask you to listen for your heartbeat, I want to give you time to actually hear it.',
        'If you feel like writing back, I’d love to know which one you kept, and where you were when you listened.'
      ],
      closing:'If you’d like to join me, membership opens the whole collection, including the music on its own. I add new recordings most weeks.',
      invite:'See what membership includes'
    }
  ]
};
