/* Words: how each mode works, the critters, and the Learn to play lessons. */
const COACH=(()=>{
  const MODES={
    classic:{name:'Classic',short:'Classic',desc:'Six garden mazes, level after level',
      rules:['Eat every spark to clear the maze. Each level is a new garden and the critters get quicker.','You have 3 lives (4 on Easy). Earn an extra life at 10,000 points.','Clear a level without getting caught for a 1,000 point bonus.']},
    wild:{name:'Wild Mazes',short:'Wild',desc:'A brand-new maze every level',
      rules:['Every level is a maze nobody has seen before, made up on the spot.','Otherwise it plays like Classic: lives, treats, bonus for a clean level.']},
    daily:{name:'Daily Maze',short:'Daily',desc:"Today's maze, the same for everyone",
      rules:['One new maze each day, always on Normal. It repeats each level, getting faster.','Your first game each day is your score for the day; play again any time for fun.','Play on days in a row to build a streak.']},
    blitz:{name:'Blitz',short:'Blitz',desc:'Two minutes, as many points as you can',
      rules:['You have 2 minutes. No lives: getting caught costs 10 seconds.','Clearing a maze adds 15 seconds and brings a fresh maze.','The second treat in each maze is an hourglass worth 8 extra seconds.']},
    dark:{name:'Lights Out',short:'Lights Out',desc:"Only Glowbug's light shows the way",
      rules:["The garden is dark. You can only see what Glowbug's light reaches.",'Moon drops shimmer through the dark, and a moon drop makes your light much bigger.',"Critters' eyes glint when they're getting close. They move a little slower in the dark."]}
  };
  const CRITTERS=[
    {k:'spider',name:'Spider',how:'Follows you by the shortest way. Now and then it spins a sticky web on the path: walking through one slows you down and breaks it.'},
    {k:'bat',name:'Bat',how:'Flies to where you are heading and tries to cut you off. Up close it comes straight for you.'},
    {k:'frog',name:'Frog',how:'Hops about at random, until it spots you down a straight path. Then it crouches (watch for the wiggle) and leaps.'},
    {k:'owl',name:'Owl',how:'Guards its corner of the maze. Come too close and its eyes flash orange: it swoops after you for a few seconds.'}
  ];
  const GENERAL=['Swipe anywhere to steer. You can swipe just before a turn and Glowbug turns as soon as it can.','A moon drop makes Glowbug glow: critters turn pale and run. Catch them for 200, 400, 800 and 1,600 points. Catch all four on one moon drop for a 2,000 bonus.','Pale critters flash when the glow is about to end.','Treats (berries, acorns, mushrooms and more) appear twice a level where Glowbug started. Grab them before they fade.','Paths that run off the edge come out the other side. Critters are slow in these tunnels.','Critters take breaks and drift to their corners, then come back hunting.'];
  const LESSONS=[
    {k:'move',name:'Moving',start:'Swipe anywhere on the screen to steer Glowbug. Eat every spark to clear the maze.',
      tips:{spark10:'Try swiping just before a corner: Glowbug turns as soon as it can.',half:'Halfway there!'}},
    {k:'moon',name:'Moon drops',start:'A spider is coming. Eat a glowing moon drop in a corner first.',
      tips:{moon:'Glowbug is glowing! The spider is pale and scared: catch it.',catch:'Caught! It comes back from the nest in a moment. Now clear the sparks.',die:"The spider got you. In a real game that costs a life. Try eating a moon drop first.",glowEnd:'The glow wore off: the spider is hunting again.'}},
    {k:'tunnel',name:'Tunnels',start:'The path in the middle row runs off both edges. Use it to escape: critters are slow in tunnels.',
      tips:{die:'Caught! Use the tunnel at the sides to get away.',half:'Nice. Keep going.'}}
  ];
  return{MODES,CRITTERS,GENERAL,LESSONS};
})();
