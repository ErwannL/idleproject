// v10.32 (G) : XP d'ouvrier et étiquette « équipe / expédition » des cartes d'ouvrier, en coréen.
export const EXACT_1032G = {
  'Comment monte un ouvrier ?': '일꾼은 어떻게 레벨업하나요?',
};
export const patterns1032G = (lookup) => {
  const t = (s) => lookup(s) ?? s;
  return [
    [/^\+1 XP par minute de travail · niveau maximal$/, () => '작업 1분당 XP +1 · 최고 레벨'],
    [/^\+1 XP par minute de travail · niveau (\d+) dans (.+)$/, (m) => `작업 1분당 XP +1 · ${m[2]} 후 레벨 ${m[1]}`],
    [/^(.+) · (.+) · Niv\. (\d+) · \+(\d+) % de vitesse · (équipe|expédition)$/, (m) => `${t(m[1])} · ${t(m[2])} · Lv. ${m[3]} · 속도 +${m[4]}% · ${m[5] === 'équipe' ? '팀' : '원정'}`],
    [/^Un ouvrier gagne 1 XP par minute passée dans un bâtiment\. Chaque niveau donne \+(\d+) % de vitesse à ce bâtiment, jusqu'au niveau (\d+) \(soit \+(\d+) %\)\. Il garde son niveau s'il change de bâtiment\.$/,
      (m) => `일꾼은 건물에서 보낸 1분마다 XP 1을 얻습니다. 레벨마다 그 건물의 속도가 +${m[1]}% 오르며, 최대 레벨 ${m[2]}(+${m[3]}%)까지입니다. 건물을 옮겨도 레벨은 유지됩니다.`],
  ];
};
