export const HUNTER_PET_RULEBOOK_VERSION='2026.12.19.1';
// Versioniertes Forever-Jägerwissen. Live-Zustand eines konkreten Tiers kommt ausschließlich von Blizzard.
export const hunterPetFamilies=Object.freeze({
  fox:Object.freeze({
    // Nur mechanische IDs/Werte. Sichtbare Namen, Fähigkeiten, Futterarten und Beschreibungen
    // werden erst aus einer verifizierten deutschen Forever-Datenquelle eingeblendet.
    ruleIds:Object.freeze({profile:'fox.family.profile',training:'fox.training'}),
    modifiers:Object.freeze({damage:0,armor:5,health:0})
  })
});

export function hunterPetFamily(slug){
  return hunterPetFamilies[String(slug||'').toLowerCase()]||null;
}


export const hunterPetMechanics=Object.freeze({
  inherited:Object.freeze({
    healthScaling:Object.freeze({ruleId:'pet.scaling.health',increasePercent:25,version:3}),
    armorFromHunter:Object.freeze({ruleId:'pet.scaling.armor',factor:0.30,version:1}),
    critFromHunter:Object.freeze({ruleId:'pet.scaling.crit',sourceRuleId:'pet.crit.inheritance',factor:1,displayKind:'inherited_component',version:3})
  }),
  focus:Object.freeze({ruleId:'pet.focus',maximum:null,regenPerSecond:10,version:2}),
  globalHealth:Object.freeze({ruleId:'pet.health.global',increasePercent:25,version:3})
});

function freshCharacterStat(character,enumKey){
  if(character?.scrapeOk===false||character?.statsConflictEnums?.includes(enumKey))return null;
  const stats=character?.statsByEnum||{};
  const fresh=new Set(Array.isArray(character?.statsFreshEnums)?character.statsFreshEnums:
    character?.statsVerified===true?Object.keys(stats):[]);
  const value=stats[enumKey];
  if(!fresh.has(enumKey)||typeof value!=='number'||!Number.isFinite(value))return null;
  const localizedName=(Array.isArray(character?.statsDetails)?character.statsDetails:[])
    .find(entry=>entry?.enum===enumKey&&typeof entry?.name==='string')?.name||null;
  return {value,name:localizedName};
}
function enduranceTraining(character){
  if(character?.scrapeOk===false||character?.talentDetailsVerified!==true)return null;
  for(const tree of Array.isArray(character?.talentDetails)?character.talentDetails:[]){
    for(const talent of Array.isArray(tree?.talents)?tree.talents:[]){
      if(Number(talent?.spellId)===19583){
        const rank=Number(talent.rank);
        return {
          rank:Number.isInteger(rank)&&rank>0?rank:null,
          name:typeof talent.name==='string'?talent.name:null,
          description:talent.description||null,
          spellId:Number(talent.spellId)||19583
        };
      }
    }
  }
  return null;
}

export function hunterPetCombatProfile(character){
  const armor=freshCharacterStat(character,'ARMOR');
  // A combined CRITICALSTRIKE enum is not a substitute for the two inputs.
  const critInput=key=>{
    const raw=character?.statsByEnum?.[key];
    return typeof raw==='number'&&Number.isFinite(raw)&&raw>=0&&raw<=100?freshCharacterStat(character,key):null;
  };
  const meleeCrit=critInput('MELEECRIT'),rangedCrit=critInput('RANGEDCRIT');
  const crit=meleeCrit&&rangedCrit?Math.max(meleeCrit.value,rangedCrit.value):null;
  return {
    inherited:{
      // The December change is relative. No absolute stamina coefficient is known.
      health:null,
      healthScaling:hunterPetMechanics.inherited.healthScaling,
      armor:armor===null?null:{
        ruleId:hunterPetMechanics.inherited.armorFromHunter.ruleId,
        inputName:armor.name,input:armor.value,
        factor:hunterPetMechanics.inherited.armorFromHunter.factor,
        value:armor.value*hunterPetMechanics.inherited.armorFromHunter.factor,
        unitName:armor.name
      },
      crit:crit===null?null:{
        ruleId:hunterPetMechanics.inherited.critFromHunter.ruleId,
        factor:hunterPetMechanics.inherited.critFromHunter.factor,
        input:crit,value:crit*hunterPetMechanics.inherited.critFromHunter.factor,
        melee:meleeCrit.value,ranged:rangedCrit.value
      },
      attackPower:{
        ruleId:'pet.scaling.ap',
        value:null,
        reason:'10 % als Rechenmodell beim Herbeirufen; der genaue Ausgangswert der Nahkampf-/Fernkampf-Angriffskraft ist nicht eindeutig belegt und online nicht getrennt verfügbar.'
      },
      hitChance:{
        ruleId:'pet.hit.source',value:null,
        reason:'Die Fernkampf-Trefferchance des Jägers ist maßgeblich. Der genaue Anteil ist unbekannt.'
      },
      expertise:{
        ruleId:'pet.expertise',
        value:null,
        reason:'Blizzard bestätigt, dass Begleiter von Expertise profitieren; ein numerischer Vererbungsfaktor ist jedoch nicht dokumentiert.'
      }
    },
    enduranceTraining:enduranceTraining(character),
    focus:hunterPetMechanics.focus,
    globalHealth:hunterPetMechanics.globalHealth
  };
}
