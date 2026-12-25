export const combatBalance = {
  fixedStep:1/60,playerGravity:1270,
  inputBufferSeconds: 0.20,
  inputBufferCapacity: 12,
  cancelFraction:.10,preciseCancel:.15,finisherRefund:.5,doorCarry:3,
  depthAssist:{forward:180,tolerance:52,step:20},
  rebound:{window:.35,hold:2,rise:.15,cooldown:5},
  buildup:{threshold:{grunt:100,elite:140,boss:180},light:35,skill:60,heavy:80,
    resist:4,multiplier:1.35,fire:{duration:3.5,tick:.5,power:.32,vulnerable:.10},
    frost:{duration:1.8,bossDuration:1.1,shatter:1.45},lightning:{duration:4,icd:.08,power:.14}},
  style:{thresholds:[0,120,260,420,600,780,920],grades:['D','C','B','A','S','SS','SSS'],
    speed:[0,0,0,0,.05,.08,.10],cooldown:[0,0,0,0,.06,.12,.18],damage:[0,0,0,0,.02,.04,.06],
    max:1000,topCrit:.08,decay:85,repeat:[72,36,18,9,4]},
  wellLead:{reachY:62,neighbourRange:262},
  comboTimeoutSeconds: 2.8,
  comboGrades: {A:10,S:20,SS:28},
  awakening:{beats:[30,41,52,63,72],durationFrames:96},
  damage:{
    incoming:{explore:.68,standard:.88,challenge:1.13},
    defenseCap:.65,
    poiseOnGuard:{phase:.25,heavy:1.20,normal:.67},
    opening:{health:1.35,poise:1.48},
    counter:{damage:.25,poise:1.30},back:{damage:.18,crit:.15},
    crit:{chance:.08,power:1.5,cap:2.4},otg:{power:.75,bounce:190},burstFloor:.38,
    recovery:{health:1.14,poise:1.21},
  },
  // Story duels. Separate life budget and break resistance: a successful read
  // still earns the short execution and the second stance is easier to break.
  // Factors are relative to that chapter's authored stats, not player DPS.
  storyDuels:{
    standard:{life:10.4,openingPoise:5.15,finalPoise:3.7},
    challenge:{life:11.8,openingPoise:5.70,finalPoise:4.1},
    // Chapter one teaches the real patterns at 220 HP. A missed opening
    // should hurt, but the roots and the charging shoulder can overlap.
    firstLesson:{groundPower:.60,strikePower:.80,chargeRead:.14,lateRecovery:.16},
    byBoss:{
      rootwarden:.85,bellsaint:1.05,tidalwidow:1.09,frostking:1.00,sunbeast:1.09,ringless:.98,
    } as Readonly<Record<string,number>>,
    // Leave the authored multi-beat attacks intact. A player who defends but
    // skips executions should not spend an extra attack cycle grinding the bar.
    challengeLife:{tidalwidow:.98,ringless:.89} as Partial<Record<string,number>>,
  },
  killXP:{explore:1,standard:1,challenge:1.12},
  defense:{
    dodgeCost:11,parryCost:6,repriseWindow:2,
    parryWindow:.24,parryOpening:.58,parryImmunity:.21,
    parryStagger:{grunt:.42,elite:.48,boss:.55},dodgeImmunity:.215,perfectDodgeWindow:.17,
    counter:{startup:.065,active:.085,recovery:.16,power:1.45,poise:29},
    execution:{range:144,laneScale:1.6,minimumWindow:0,eliteWindow:3,bossWindow:4.5,finale:1.2,bonus:1.3,refill:.5,refund:2},
  },
  bloodMoon: {
    comboThreshold: 35,
    duration: 10,
    cooldownAfterSurge: 18,
    activationInvulnerability: 0.75,
    healFraction: 0.15,
    restoredMana: 30,
    damageMultiplier: 1.35,
    actionSpeedMultiplier: 1.22,
    moveSpeedMultiplier: 1.18,
    damageReduction: 0.15,
    lifeSteal: 0.035,
    finisherAttackMultiplier: 5,
    finisherPoiseDamage: 165,
    finisherLaunchSpeed: 320,
    finisherInvulnerability: 1.15,
    finisherRecoverySeconds: 0.34,
    finisherComboBonusPerHit: 0.01,
    finisherComboBonusCap: 0.45,
  },
} as const;

export const bloodMoonMove = {
  id: 'blood_moon_finisher',
  name: '血月 · 苍穹断灭',
  color: '#f43f5e',
} as const;
