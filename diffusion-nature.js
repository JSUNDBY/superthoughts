/** Quiet, abstract studies of light passing through natural forms. Time is seconds. */
const TAU = Math.PI * 2;

function linear(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [p, color] of stops) g.addColorStop(p, color);
  ctx.fillStyle = g;
}

function ground(ctx, w, h, stops) {
  linear(ctx, 0, 0, w * .18, h, stops);
  ctx.fillRect(0, 0, w, h);
}

function glow(ctx, x, y, rx, ry, stops) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [p, color] of stops) g.addColorStop(p, color);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function shape(ctx, coords, stops, draw) {
  ctx.beginPath();
  draw();
  ctx.closePath();
  linear(ctx, ...coords, stops);
  ctx.save();
  ctx.filter = "blur(7px)";
  ctx.fill();
  ctx.restore();
}

// Color belongs to the transmitted light itself; geometry and motion stay shared.
const LIGHT_PALETTES = {
  arrival: {shadow:'#18283c', base:'#3d4b64', fold:'#975769', lit:'#e4a468', light:'#ffe1a3', edge:'#bb6676', air:'#81a9c7'},
  pearl: {shadow:'#14273f', base:'#284c6c', fold:'#678ca7', lit:'#9fc9c2', light:'#e6e8de', edge:'#997eac', air:'#8cb6ce', reflection:'#ce98af', undertone:'#80c0b7'},
  honey: {shadow:'#302433', base:'#523b50', fold:'#557b94', lit:'#d3a6b5', light:'#f3e8dd', edge:'#ac6f89', air:'#93bad1', reflection:'#93c7d6', undertone:'#ca87a5'},
  slate: {shadow:'#1b2931', base:'#345650', fold:'#689279', lit:'#a3c7ba', light:'#e3e5d3', edge:'#6d8eaa', air:'#89b9ba', reflection:'#9aa5d1', undertone:'#c18d9e'},
  linen: {shadow:'#182b35', base:'#355a67', fold:'#609c97', lit:'#b6c5bc', light:'#f1e2dc', edge:'#b57c92', air:'#9caed1', reflection:'#d998af', undertone:'#92bcb5'},
  stress: {shadow:'#19323c', base:'#315561', fold:'#608a91', lit:'#d4b891', light:'#f7e4b7', edge:'#b77f78', air:'#93b9ae', reflection:'#ecc58f', undertone:'#87afb5'},
  ritual: {shadow:'#242a3b', base:'#495066', fold:'#748791', lit:'#c5b8af', light:'#f3e7cd', edge:'#a78c7f', air:'#a0bbbd', reflection:'#d8bd8d', undertone:'#a2a7bf'},
  urge: {shadow:'#183139', base:'#31525a', fold:'#6d9b99', lit:'#aac8b4', light:'#f0e0b4', edge:'#b18a74', air:'#8cb9ad', reflection:'#e4b78e', undertone:'#71b4b2'},
  reason: {shadow:'#202a3a', base:'#455061', fold:'#6b8190', lit:'#c8aeb0', light:'#f4e5d7', edge:'#ac8299', air:'#98b9bd', reflection:'#d8a9a0', undertone:'#8fb6af'},
  asking: {shadow:'#202b34', base:'#38545f', fold:'#678887', lit:'#d2b3a0', light:'#f4dfbd', edge:'#a16f78', air:'#86aeb7', reflection:'#e2b697', undertone:'#789e9c'},
  tense: {shadow:'#1f242e', base:'#3f4a57', fold:'#6f7f86', lit:'#d6b49a', light:'#f6e3c9', edge:'#a9757a', air:'#90b1b9', reflection:'#e3b08f', undertone:'#86a9a4'},
  abundance: {shadow:'#241d1a', base:'#4a3a2e', fold:'#7d6346', lit:'#e0b878', light:'#f7e3b5', edge:'#b07a4e', air:'#a9b7a0', reflection:'#efc67e', undertone:'#8f9f7e'},
  empower: {shadow:'#2a1c1c', base:'#5a3630', fold:'#8e5a44', lit:'#e8a86a', light:'#ffd9a0', edge:'#b85c4a', air:'#c7a98a', reflection:'#f0b06f', undertone:'#a27460'},
  week: {shadow:'#1c2326', base:'#34464a', fold:'#5f7a73', lit:'#d9b37f', light:'#f5e2bc', edge:'#a97a5a', air:'#9fb8ad', reflection:'#e8bb84', undertone:'#7fa39a'},
  cThreMinuRese: {shadow:'#14231d', base:'#2e4b3f', fold:'#4f7c6a', lit:'#76ceda', light:'#cdeef3', edge:'#4ea69f', air:'#95bbab', reflection:'#8bcce3', undertone:'#6fa38e'},
  cFiveMinuCalm: {shadow:'#221423', base:'#482e4b', fold:'#774f7c', lit:'#da76b0', light:'#f3cde3', edge:'#a64e93', air:'#b695bb', reflection:'#e38bb3', undertone:'#9d6fa3'},
  cFiveMinuMornCl: {shadow:'#212314', base:'#464b2e', fold:'#747c4f', lit:'#93da76', light:'#d8f3cd', edge:'#79a64e', air:'#b4bb95', reflection:'#99e38b', undertone:'#9aa36f'},
  cAPracForInnePe: {shadow:'#141c23', base:'#2e3e4b', fold:'#4f677c', lit:'#7676da', light:'#cdcdf3', edge:'#4e5fa6', air:'#95a9bb', reflection:'#978be3', undertone:'#6f8ba3'},
  cCalmConfRese: {shadow:'#231417', base:'#4b2e35', fold:'#7c4f5a', lit:'#da9376', light:'#f3d8cd', edge:'#a6564e', air:'#bb959e', reflection:'#e3b18b', undertone:'#a36f7c'},
  cCleaYourMindFo: {shadow:'#142314', base:'#2e4b30', fold:'#4f7c51', lit:'#76dab0', light:'#cdf3e3', edge:'#4ea670', air:'#95bb97', reflection:'#8be3ca', undertone:'#6fa372'},
  cStreRele: {shadow:'#231e14', base:'#4b412e', fold:'#7c6c4f', lit:'#c9da76', light:'#edf3cd', edge:'#a6a34e', air:'#bbad95', reflection:'#c9e38b', undertone:'#a3906f'},
  cCreaRese: {shadow:'#142322', base:'#2e4b49', fold:'#4f7c79', lit:'#76acda', light:'#cde1f3', edge:'#4e8fa6', air:'#95bbb8', reflection:'#8bafe3', undertone:'#6fa39f'},
  cSetDownGuil: {shadow:'#231420', base:'#4b2e45', fold:'#7c4f72', lit:'#da768f', light:'#f3cdd6', edge:'#a64e75', air:'#bb95b3', reflection:'#e38b95', undertone:'#a36f98'},
  cAbunMind: {shadow:'#1b2314', base:'#3c4b2e', fold:'#657c4f', lit:'#76da7a', light:'#cdf3cf', edge:'#5ca64e', air:'#a7bb95', reflection:'#8be39a', undertone:'#89a36f'},
  cCleaBoun: {shadow:'#231514', base:'#4b312e', fold:'#7c534f', lit:'#dab576', light:'#f3e5cd', edge:'#a6734e', air:'#bb9895', reflection:'#e3ce8b', undertone:'#a3746f'},
  cEmotClar: {shadow:'#14231a', base:'#2e4b39', fold:'#4f7c60', lit:'#76dad2', light:'#cdf3f0', edge:'#4ea68d', air:'#95bba3', reflection:'#8bdfe3', undertone:'#6fa383'},
  cEvenSett: {shadow:'#232314', base:'#4b4a2e', fold:'#7c7b4f', lit:'#a8da76', light:'#e0f3cd', edge:'#8ba64e', air:'#bbba95', reflection:'#abe38b', undertone:'#a3a16f'},
  cGrouYourMind: {shadow:'#141f23', base:'#2e444b', fold:'#4f707c', lit:'#768ada', light:'#cdd5f3', edge:'#4e72a6', air:'#95b1bb', reflection:'#8b91e3', undertone:'#6f96a3'},
  cLetTheDayClos: {shadow:'#23141b', base:'#4b2e3b', fold:'#7c4f63', lit:'#da7e76', light:'#f3d0cd', edge:'#a64e58', air:'#bb95a6', reflection:'#e39e8b', undertone:'#a36f86'},
  cQuieTheMind: {shadow:'#162314', base:'#334b2e', fold:'#567c4f', lit:'#76da9b', light:'#cdf3db', edge:'#4ea65d', air:'#9bbb95', reflection:'#8be3b8', undertone:'#77a36f'},
  cReigInneVita: {shadow:'#231a14', base:'#4b3b2e', fold:'#7c624f', lit:'#dad676', light:'#f3f1cd', edge:'#a6914e', air:'#bba595', reflection:'#dbe38b', undertone:'#a3856f'},
  cEmotRegu: {shadow:'#14231f', base:'#2e4b43', fold:'#4f7c6f', lit:'#76c1da', light:'#cde9f3', edge:'#4ea1a6', air:'#95bbb0', reflection:'#8bc1e3', undertone:'#6fa395'},
  cEmotSoft: {shadow:'#231423', base:'#4b2e4b', fold:'#7c4f7b', lit:'#da76a3', light:'#f3cdde', edge:'#a64e88', air:'#bb95ba', reflection:'#e38ba7', undertone:'#a36fa2'},
  cEvenRele: {shadow:'#1f2314', base:'#424b2e', fold:'#6e7c4f', lit:'#86da76', light:'#d3f3cd', edge:'#6ea64e', air:'#afbb95', reflection:'#8de38b', undertone:'#93a36f'},
  cEvenUnwi: {shadow:'#141a23', base:'#2e3a4b', fold:'#4f617c', lit:'#8276da', light:'#d2cdf3', edge:'#4e54a6', air:'#95a4bb', reflection:'#a28be3', undertone:'#6f84a3'},
  cGratRese: {shadow:'#231415', base:'#4b2e31', fold:'#7c4f54', lit:'#daa076', light:'#f3ddcd', edge:'#a6614e', air:'#bb9599', reflection:'#e3bc8b', undertone:'#a36f75'},
  cGrouIntoYourBo: {shadow:'#142317', base:'#2e4b33', fold:'#4f7c57', lit:'#76dabd', light:'#cdf3e8', edge:'#4ea67b', air:'#95bb9c', reflection:'#8be3d6', undertone:'#6fa379'},
  cMornCalmActi: {shadow:'#232014', base:'#4b442e', fold:'#7c714f', lit:'#bcda76', light:'#e8f3cd', edge:'#9ea64e', air:'#bbb295', reflection:'#bde38b', undertone:'#a3976f'},
  cPresRech: {shadow:'#142323', base:'#2e4a4b', fold:'#4f7a7c', lit:'#769fda', light:'#cdddf3', edge:'#4e84a6', air:'#95b9bb', reflection:'#8ba4e3', undertone:'#6fa0a3'},
  cNervSystRese: {shadow:'#23141e', base:'#4b2e41', fold:'#7c4f6c', lit:'#da7682', light:'#f3cdd2', edge:'#a64e6a', air:'#bb95ae', reflection:'#e38c8b', undertone:'#a36f91'},
  cReleAnxi: {shadow:'#192314', base:'#394b2e', fold:'#5f7c4f', lit:'#76da87', light:'#cdf3d3', edge:'#50a64e', air:'#a3bb95', reflection:'#8be3a6', undertone:'#82a36f'},
  cShifTime: {shadow:'#231714', base:'#4b352e', fold:'#7c594f', lit:'#dac176', light:'#f3eacd', edge:'#a67f4e', air:'#bb9d95', reflection:'#e3d98b', undertone:'#a37b6f'},
  cGrouInGrat: {shadow:'#14231c', base:'#2e4b3d', fold:'#4f7c66', lit:'#76d5da', light:'#cdf1f3', edge:'#4ea698', air:'#95bba8', reflection:'#8bd3e3', undertone:'#6fa38a'},
  cQuanAbunTuni: {shadow:'#222314', base:'#494b2e', fold:'#787c4f', lit:'#9bda76', light:'#dbf3cd', edge:'#80a64e', air:'#b7bb95', reflection:'#a0e38b', undertone:'#9ea36f'},
  cTheQuanFiel: {shadow:'#141d23', base:'#2e404b', fold:'#4f6b7c', lit:'#767dda', light:'#cdd0f3', edge:'#4e66a6', air:'#95acbb', reflection:'#908be3', undertone:'#6f8fa3'},
  cPureConn: {shadow:'#231419', base:'#4b2e37', fold:'#7c4f5d', lit:'#da8b76', light:'#f3d5cd', edge:'#a64f4e', air:'#bb95a1', reflection:'#e3aa8b', undertone:'#a36f80'},
  cResoOfMindAndH: {shadow:'#142314', base:'#2f4b2e', fold:'#507c4f', lit:'#76daa8', light:'#cdf3e0', edge:'#4ea669', air:'#96bb95', reflection:'#8be3c3', undertone:'#71a36f'},
  cUnivCreaEner: {shadow:'#231c14', base:'#4b3e2e', fold:'#7c684f', lit:'#d1da76', light:'#eff3cd', edge:'#a69c4e', air:'#bbaa95', reflection:'#d0e38b', undertone:'#a38c6f'},
  cAwakToTheFiftD: {shadow:'#142321', base:'#2e4b47', fold:'#4f7c75', lit:'#76b4da', light:'#cde4f3', edge:'#4e96a6', air:'#95bbb5', reflection:'#8bb6e3', undertone:'#6fa39b'},
  cFlowStatActi: {shadow:'#231421', base:'#4b2e47', fold:'#7c4f76', lit:'#da7696', light:'#f3cdd9', edge:'#a64e7c', air:'#bb95b6', reflection:'#e38b9c', undertone:'#a36f9c'},
  cVitaAndBala: {shadow:'#1d2314', base:'#3f4b2e', fold:'#697c4f', lit:'#79da76', light:'#cef3cd', edge:'#63a64e', air:'#aabb95', reflection:'#8be393', undertone:'#8da36f'},
  yesmouth: {shadow:'#231416', base:'#4b2e33', fold:'#7c4f57', lit:'#da9476', light:'#f3d8cd', edge:'#a6574e', air:'#bb959b', reflection:'#e3b18b', undertone:'#a36f78'},
  phone: {shadow:'#231c14', base:'#4b3e2e', fold:'#7c674f', lit:'#dac376', light:'#f3eacd', edge:'#a6804e', air:'#bba995', reflection:'#e3db8b', undertone:'#a38b6f'},
  enough: {shadow:'#231a14', base:'#4b3a2e', fold:'#7c614f', lit:'#dabc76', light:'#f3e7cd', edge:'#a67a4e', air:'#bba495', reflection:'#e3d58b', undertone:'#a3846f'},
  connect: {shadow:'#1c0610', base:'#4a0f22', fold:'#7a1e34', lit:'#f0a45a', light:'#fbe0b8', edge:'#c75b3c', air:'#a8606e', reflection:'#f6c27a', undertone:'#6e1e2c'},
  stillsleep: {shadow:'#07090b', base:'#1a1712', fold:'#3a2a1e', lit:'#b2582a', light:'#e2b98a', edge:'#7a4a2a', air:'#22423a', reflection:'#c98a50', undertone:'#2c3a3e'},
  waketense: {shadow:'#120d0a', base:'#2c2118', fold:'#5a3e2a', lit:'#ff9650', light:'#ecc480', edge:'#d6965c', air:'#2e3e42', reflection:'#ecc480', undertone:'#6a3a24'},
  twomin: {shadow:'#0d1312', base:'#26302c', fold:'#4a5a52', lit:'#e2e8d6', light:'#eef0e4', edge:'#96684e', air:'#52806f', reflection:'#cfd8c4', undertone:'#3c4a40'},
  bedmind: {shadow:'#08080a', base:'#14181a', fold:'#18281f', lit:'#e8aa60', light:'#f0be78', edge:'#c46e3c', air:'#18281f', reflection:'#d68c58', undertone:'#2a1a12'},
  receive: {shadow:'#0a120d', base:'#13241a', fold:'#2a4a36', lit:'#ff8caa', light:'#ffe8ec', edge:'#96ecc8', air:'#24403a', reflection:'#ffe8ec', undertone:'#5a2a3a'},
  qreset: {shadow:'#100e09', base:'#1d1a12', fold:'#3a3a22', lit:'#d2ff96', light:'#f4ffe2', edge:'#46c8be', air:'#1e3a36', reflection:'#f4ffe2', undertone:'#3a4a1e'},
  lovemiss: {shadow:'#140c0a', base:'#241612', fold:'#4a2a1e', lit:'#ffc58a', light:'#fff1e0', edge:'#e88a6a', air:'#3a2018', reflection:'#fff1e0', undertone:'#4a2418'},
  kindling: {shadow:'#140d08', base:'#26180e', fold:'#4e2e16', lit:'#ffb866', light:'#fff0dc', edge:'#f0884a', air:'#3a2412', reflection:'#fff0dc', undertone:'#4e2a12'},
  setdown: {shadow:'#0f0d0a', base:'#1f1a14', fold:'#3d3226', lit:'#e8c08a', light:'#f7ead6', edge:'#c98f55', air:'#2b241b', reflection:'#f7ead6', undertone:'#3a2c1e'},
  letin: {shadow:'#120a0c', base:'#22141a', fold:'#45262f', lit:'#f0b9a0', light:'#fbebe2', edge:'#d98a78', air:'#2e1a20', reflection:'#fbebe2', undertone:'#40222a'},
  midday: {shadow:'#0b0f12', base:'#15202a', fold:'#2a3d4c', lit:'#a8cbe0', light:'#eaf3f8', edge:'#7aa6c2', air:'#1b2a36', reflection:'#eaf3f8', undertone:'#223443'},
  cDrifSlee: {shadow:'#141a23', base:'#2e3a4b', fold:'#4f627c', lit:'#dab976', light:'#f3e6cd', edge:'#a6774e', air:'#95a5bb', reflection:'#e3d28b', undertone:'#6f85a3'},
  cFreqAbun: {shadow:'#14231c', base:'#2e4b3d', fold:'#4f7c66', lit:'#dab576', light:'#f3e5cd', edge:'#a6744e', air:'#95bba8', reflection:'#e3cf8b', undertone:'#6fa389'},
  cDeepStar: {shadow:'#231c14', base:'#4b3d2e', fold:'#7c664f', lit:'#76b9da', light:'#cde6f3', edge:'#4e9aa6', air:'#bba895', reflection:'#8bbae3', undertone:'#a3896f'},
  cQuieConf: {shadow:'#212314', base:'#464b2e', fold:'#747c4f', lit:'#a376da', light:'#decdf3', edge:'#644ea6', air:'#b4bb95', reflection:'#be8be3', undertone:'#9aa36f'},
  cOpenAbun: {shadow:'#162314', base:'#324b2e', fold:'#557c4f', lit:'#da76a1', light:'#f3cddd', edge:'#a64e86', air:'#9abb95', reflection:'#e38ba5', undertone:'#76a36f'},
  cSteaCalm: {shadow:'#14231c', base:'#2e4b3e', fold:'#4f7c68', lit:'#daba76', light:'#f3e7cd', edge:'#a6784e', air:'#95bbaa', reflection:'#e3d38b', undertone:'#6fa38c'},
  cSleeLigh: {shadow:'#142023', base:'#2e454b', fold:'#4f717c', lit:'#8ada76', light:'#d5f3cd', edge:'#71a64e', air:'#95b2bb', reflection:'#91e38b', undertone:'#6f97a3'},
  cSleeGrou: {shadow:'#141523', base:'#2e304b', fold:'#4f537c', lit:'#76dad2', light:'#cdf3f0', edge:'#4ea68d', air:'#9598bb', reflection:'#8bdfe3', undertone:'#6f74a3'},
  cWeigLess: {shadow:'#1d1423', base:'#402e4b', fold:'#6a4f7c', lit:'#7976da', light:'#cecdf3', edge:'#4e5da6', air:'#ac95bb', reflection:'#9a8be3', undertone:'#8e6fa3'},
  cDeepNerv: {shadow:'#23141f', base:'#4b2e43', fold:'#7c4f6f', lit:'#da76cb', light:'#f3cded', edge:'#a24ea6', air:'#bb95b0', reflection:'#e38bca', undertone:'#a36f94'},
  cGrouLigh: {shadow:'#231414', base:'#4b2e2f', fold:'#7c4f51', lit:'#da9076', light:'#f3d7cd', edge:'#a6544e', air:'#bb9596', reflection:'#e3ae8b', undertone:'#a36f71'},
  cWholBein: {shadow:'#232314', base:'#4b4b2e', fold:'#7c7c4f', lit:'#86da76', light:'#d3f3cd', edge:'#6ea64e', air:'#bbbb95', reflection:'#8ee38b', undertone:'#a3a36f'},
  cRestShar: {shadow:'#1a2314', base:'#394b2e', fold:'#607c4f', lit:'#76d8da', light:'#cdf2f3', edge:'#4ea696', air:'#a3bb95', reflection:'#8bd6e3', undertone:'#83a36f'},
  cSettBody: {shadow:'#142317', base:'#2e4b35', fold:'#4f7c5a', lit:'#8a76da', light:'#d5cdf3', edge:'#4e4ea6', air:'#95bb9e', reflection:'#a88be3', undertone:'#6fa37b'},
  cSteaAliv: {shadow:'#142321', base:'#2e4b47', fold:'#4f7c75', lit:'#da76b4', light:'#f3cde4', edge:'#a64e96', air:'#95bbb5', reflection:'#e38bb6', undertone:'#6fa39b'},
  cDeepConf: {shadow:'#141c23', base:'#2e3e4b', fold:'#4f677c', lit:'#daaf76', light:'#f3e2cd', edge:'#a66e4e', air:'#95a9bb', reflection:'#e3c98b', undertone:'#6f8ba3'},
  cEmotRene: {shadow:'#151423', base:'#302e4b', fold:'#534f7c', lit:'#8fda76', light:'#d6f3cd', edge:'#75a64e', air:'#9895bb', reflection:'#95e38b', undertone:'#746fa3'},
  cQuanIden: {shadow:'#1f1423', base:'#432e4b', fold:'#6e4f7c', lit:'#76dad3', light:'#cdf3f0', edge:'#4ea68e', air:'#af95bb', reflection:'#8bdde3', undertone:'#946fa3'},
  cEmpaStea: {shadow:'#23141e', base:'#4b2e42', fold:'#7c4f6e', lit:'#8176da', light:'#d1cdf3', edge:'#4e55a6', air:'#bb95af', reflection:'#a18be3', undertone:'#a36f93'},
  cEmpaYour: {shadow:'#231415', base:'#4b2e30', fold:'#7c4f52', lit:'#da76bc', light:'#f3cde7', edge:'#a64e9d', air:'#bb9597', reflection:'#e38bbd', undertone:'#a36f73'},
  cSuspLigh: {shadow:'#231c14', base:'#4b3e2e', fold:'#7c684f', lit:'#daa676', light:'#f3dfcd', edge:'#a6674e', air:'#bbaa95', reflection:'#e3c18b', undertone:'#a38c6f'},
  cEighPeac: {shadow:'#212314', base:'#464b2e', fold:'#747c4f', lit:'#97da76', light:'#daf3cd', edge:'#7da64e', air:'#b5bb95', reflection:'#9de38b', undertone:'#9aa36f'},
  cArriTabl: {shadow:'#192414', base:'#364c2f', fold:'#5c7c50', lit:'#dab577', light:'#f3e5ce', edge:'#a6754e', air:'#9fbb95', reflection:'#e3cf8c', undertone:'#7ea470'},
  cHungHabi: {shadow:'#14241a', base:'#2f4c38', fold:'#507c5f', lit:'#c6da77', light:'#ecf3ce', edge:'#a6a64e', air:'#95bba2', reflection:'#c6e38c', undertone:'#70a481'},
  cPausEati: {shadow:'#142423', base:'#2f4c4a', fold:'#507c79', lit:'#9eda77', light:'#ddf3ce', edge:'#83a64e', air:'#95bbb9', reflection:'#a3e38c', undertone:'#70a4a0'},
  cEatiSens: {shadow:'#141c24', base:'#2f3c4c', fold:'#50657c', lit:'#dacd77', light:'#f3eece', edge:'#a6894e', air:'#95a7bb', reflection:'#e3e38c', undertone:'#7088a4'},
  cStorTell: {shadow:'#161424', base:'#322f4c', fold:'#56507c', lit:'#87da77', light:'#d4f3ce', edge:'#6fa64e', air:'#9a95bb', reflection:'#8fe38c', undertone:'#7770a4'},
  cEmotWeat: {shadow:'#201424', base:'#442f4c', fold:'#70507c', lit:'#daa577', light:'#f3dfce', edge:'#a6664e', air:'#b195bb', reflection:'#e3c08c', undertone:'#9670a4'},
  cYourForw: {shadow:'#24141f', base:'#4c2f42', fold:'#7c506d', lit:'#b2da77', light:'#e4f3ce', edge:'#95a64e', air:'#bb95af', reflection:'#b5e38c', undertone:'#a47092'},
  cBefoSurg: {shadow:'#0d1416', base:'#1b2a2e', fold:'#2f4a50', lit:'#9fcfd2', light:'#e6f4f3', edge:'#6fa9ae', air:'#20343a', reflection:'#e6f4f3', undertone:'#2a4146'}
};
function rgba(hex, opacity) {
  return `rgba(${parseInt(hex.slice(1,3),16)},${parseInt(hex.slice(3,5),16)},${parseInt(hex.slice(5,7),16)},${opacity})`;
}

/** Pearl light transmitted through overlapping, olive-gray contours. */
function paintDiffusion(ctx, w, h, t, color = 'olive') {
  if (color === 'linen') { paintPrecious(ctx, w, h, t); return; }
  const p = LIGHT_PALETTES[color];
  const ink = (key, opacity=1) => p ? rgba(p[key], opacity) : null;
  const breathe = Math.sin(t * .25);
  const sway = Math.sin(t * .18 + .8);
  const cx = w * (.53 + .018 * sway);

  ground(ctx, w, h, [[0, (ink('shadow') || '#292e2e')], [.48, (ink('base') || '#454c49')], [1, (ink('shadow') || '#252b2b')]]);
  glow(ctx, cx, h * .48, w * .66, h * .78, [[0, (ink('air', .26) || 'rgba(196,199,177,.26)')], [.47, (ink('air', .15) || 'rgba(154,165,147,.15)')], [1, (ink('air', 0) || 'rgba(150,162,145,0)')]]);

  // A far translucent volume curves around the center instead of forming a flat panel.
  shape(ctx, [w * .12, 0, w * .82, h], [[0, (ink('shadow') || '#343b39')], [.36, (ink('fold') || '#606961')], [.63, (ink('lit') || '#8b9283')], [1, (ink('base') || '#4e5953')]], () => {
    ctx.moveTo(-w * .12, -h * .12);
    ctx.bezierCurveTo(w * .42, -h * .12, w * (.69 + .012 * breathe), h * .10, w * (.66 + .018 * breathe), h * .45);
    ctx.bezierCurveTo(w * .63, h * .76, w * .84, h * 1.10, w * .78, h * 1.13);
    ctx.lineTo(-w * .12, h * 1.13);
  });
  glow(ctx, cx - w * .12, h * .54, w * .30, h * .69, [[0, (ink('shadow', .31) || 'rgba(25,34,33,.31)')], [.58, (ink('shadow', .13) || 'rgba(29,39,36,.13)')], [1, (ink('shadow', 0) || 'rgba(29,39,36,0)')]]);

  // Wide luminous chamber, with the strongest light slightly off center.
  glow(ctx, cx + w * .09, h * .44, w * .42, h * .77, [[0, (ink('light', .70) || 'rgba(226,222,190,.70)')], [.33, (ink('lit', .48) || 'rgba(207,209,181,.48)')], [.7, (ink('air', .17) || 'rgba(185,193,169,.17)')], [1, (ink('air', 0) || 'rgba(185,193,169,0)')]]);
  glow(ctx, cx + w * .05, h * .53, w * .24, h * .58, [[0, (ink('light', .29) || 'rgba(239,230,200,.29)')], [.57, (ink('lit', .12) || 'rgba(220,222,195,.12)')], [1, (ink('lit', 0) || 'rgba(220,222,195,0)')]]);

  // Near membranes roll from shade into light, then back into shade.
  shape(ctx, [w * .10, h * .12, w * .78, h * .80], [[0, (ink('shadow') || '#252e2d')], [.32, (ink('base') || '#424c46')], [.64, (ink('fold') || '#828b7c')], [.83, (ink('lit', .55) || 'rgba(164,168,143,.55)')], [1, (ink('lit', 0) || 'rgba(174,177,153,0)')]], () => {
    ctx.moveTo(-w * .12, -h * .12);
    ctx.lineTo(w * (.35 + .012 * sway), -h * .12);
    ctx.bezierCurveTo(w * (.26 + .018 * breathe), h * .25, w * .31, h * .67, w * (.50 + .018 * sway), h * 1.12);
    ctx.lineTo(-w * .12, h * 1.12);
  });
  glow(ctx, w * .34, h * .57, w * .25, h * .77, [[0, (ink('shadow', .29) || 'rgba(30,39,37,.29)')], [.62, (ink('shadow', .11) || 'rgba(35,45,41,.11)')], [1, (ink('shadow', 0) || 'rgba(35,45,41,0)')]]);
  shape(ctx, [w * .67, 0, w * .96, h * .72], [[0, (ink('edge', 0) || 'rgba(168,174,151,0)')], [.23, (ink('edge', .28) || 'rgba(129,140,122,.28)')], [.55, (ink('base') || '#59645a')], [1, (ink('shadow') || '#2d3834')]], () => {
    ctx.moveTo(w * (.86 + .01 * breathe), -h * .12);
    ctx.bezierCurveTo(w * .73, h * .21, w * (.79 + .014 * sway), h * .59, w * .64, h * 1.12);
    ctx.lineTo(w * 1.12, h * 1.12);
    ctx.lineTo(w * 1.12, -h * .12);
  });
  glow(ctx, w * .57, h * 1.03, w * .59, h * .37, [[0, (ink('shadow', .23) || 'rgba(26,34,33,.23)')], [.62, (ink('shadow', .09) || 'rgba(29,37,35,.09)')], [1, (ink('shadow', 0) || 'rgba(29,37,35,0)')]]);
  if (p?.reflection) {
    // Broad reflected color follows the membrane, with no sparkle or global hue cycling.
    glow(ctx, w * (.68 + .015 * sway), h * .19, w * .38, h * .51,
      [[0, rgba(p.reflection, .25)], [.50, rgba(p.reflection, .12)], [1, rgba(p.reflection, 0)]]);
    glow(ctx, w * .46, h * (.80 + .018 * breathe), w * .44, h * .32,
      [[0, rgba(p.undertone, .24)], [.53, rgba(p.undertone, .10)], [1, rgba(p.undertone, 0)]]);
  }
}

/** A long, rounded opening: rose-pearl light turns through sea-glass and blue shadow. */
function paintPrecious(ctx, w, h, t) {
  const drift = Math.sin(t * .17 + .6);
  const rise = Math.sin(t * .12 - .4);
  const y = h * (.52 + .014 * rise);
  ground(ctx,w,h,[[0,'#233043'],[.52,'#345d66'],[1,'#202e3d']]);
  glow(ctx,w*.70,h*.32,w*.57,h*.76,[[0,'rgba(176,126,157,.37)'],[.52,'rgba(114,135,174,.21)'],[1,'rgba(114,135,174,0)']]);

  // The distant rounded underside holds warm color above a cool deep recess.
  shape(ctx,[w*.08,h*.08,w*.92,h*.71],[[0,'#293d57'],[.35,'#577d91'],[.68,'#ba8eab'],[1,'#627b98']],()=>{
    ctx.moveTo(-w*.12,-h*.12);ctx.lineTo(w*1.12,-h*.12);
    ctx.lineTo(w*1.12,y-h*.11);
    ctx.bezierCurveTo(w*.80,y-h*.25,w*(.53+.02*drift),y+h*.06,-w*.12,y-h*.18);
  });
  glow(ctx,w*.49,y-h*.03,w*.67,h*.24,[[0,'rgba(19,38,56,.39)'],[.6,'rgba(24,45,59,.16)'],[1,'rgba(24,45,59,0)']]);

  // A continuous softly illuminated arc, rather than another vertical light column.
  shape(ctx,[0,y-h*.16,w,y+h*.24],[[0,'rgba(151,191,202,0)'],[.25,'rgba(123,188,184,.62)'],[.49,'rgba(238,202,219,.65)'],[.73,'rgba(216,195,230,.45)'],[1,'rgba(139,178,205,0)']],()=>{
    ctx.moveTo(-w*.12,y-h*.13);
    ctx.bezierCurveTo(w*.25,y+h*.18,w*.67,y-h*.26,w*1.12,y-h*.05);
    ctx.lineTo(w*1.12,y+h*.16);
    ctx.bezierCurveTo(w*.65,y-h*.07,w*.25,y+h*.36,-w*.12,y+h*.06);
  });
  glow(ctx,w*(.57+.017*drift),y+h*.04,w*.47,h*.28,[[0,'rgba(243,220,225,.43)'],[.42,'rgba(225,185,210,.21)'],[1,'rgba(225,185,210,0)']]);
  glow(ctx,w*.22,y+h*.07,w*.34,h*.35,[[0,'rgba(132,201,184,.30)'],[.58,'rgba(119,182,186,.13)'],[1,'rgba(119,182,186,0)']]);

  // A nearby curved surface partly veils the light, establishing a second depth.
  shape(ctx,[w*.06,y+h*.12,w*.88,h],[[0,'#29495b'],[.33,'rgba(89,157,148,.85)'],[.63,'rgba(132,128,166,.67)'],[1,'#253646']],()=>{
    ctx.moveTo(-w*.12,y+h*.20);
    ctx.bezierCurveTo(w*.27,y+h*.44,w*.70,y+h*.07,w*1.12,y+h*.30);
    ctx.lineTo(w*1.12,h*1.12);ctx.lineTo(-w*.12,h*1.12);
  });
  glow(ctx,w*.66,h*.82,w*.42,h*.39,[[0,'rgba(199,129,158,.19)'],[.56,'rgba(140,140,186,.09)'],[1,'rgba(140,140,186,0)']]);
  glow(ctx,w*.13,h*.63,w*.33,h*.74,[[0,'rgba(15,33,47,.31)'],[.61,'rgba(18,34,49,.12)'],[1,'rgba(18,34,49,0)']]);
}

/** Warm stone and almond membranes slowly opening around transmitted light. */
function paintUnfurling(ctx, w, h, t) {
  const open = Math.sin(t * .22 - .4);
  const lean = Math.sin(t * .17 + 1.1);
  const seam = w * (.50 + .018 * open);
  ground(ctx, w, h, [[0, '#373733'], [.50, '#585850'], [1, '#343632']]);
  glow(ctx, seam, h * .47, w * .61, h * .78, [[0, 'rgba(179,172,150,.25)'], [.62, 'rgba(151,149,132,.09)'], [1, 'rgba(151,149,132,0)']]);

  // The interior glow stays broad and low in contrast as its enclosure shifts.
  glow(ctx, seam + w * .08, h * .46, w * .40, h * .73, [[0, 'rgba(224,210,179,.56)'], [.37, 'rgba(207,195,167,.35)'], [.72, 'rgba(181,177,157,.13)'], [1, 'rgba(181,177,157,0)']]);
  shape(ctx, [w * .03, h * .10, w * .76, h * .88], [[0, '#343833'], [.35, '#61655b'], [.61, '#999b88'], [.82, 'rgba(185,180,153,.43)'], [1, 'rgba(202,191,163,0)']], () => {
    ctx.moveTo(-w * .12, -h * .12);
    ctx.lineTo(w * (.76 + .010 * lean), -h * .12);
    ctx.bezierCurveTo(w * .56, h * .19, seam - w * .19, h * .35, seam - w * (.10 + .009 * open), h * .53);
    ctx.bezierCurveTo(seam - w * .02, h * .77, w * .66, h * .92, w * .84, h * 1.12);
    ctx.lineTo(-w * .12, h * 1.12);
  });
  glow(ctx, seam - w * .10, h * .54, w * .31, h * .55, [[0, 'rgba(32,37,33,.32)'], [.59, 'rgba(41,45,39,.12)'], [1, 'rgba(41,45,39,0)']]);

  // A gently lit underside rounds the opening; its ends continue off canvas.
  shape(ctx, [w * .20, h * .26, w * .94, h * .90], [[0, 'rgba(178,177,155,0)'], [.23, 'rgba(186,179,153,.32)'], [.52, '#9b9984'], [.78, '#62665b'], [1, '#353a35']], () => {
    ctx.moveTo(w * (.87 + .011 * lean), -h * .12);
    ctx.lineTo(w * 1.12, -h * .12);
    ctx.lineTo(w * 1.12, h * 1.12);
    ctx.lineTo(w * .57, h * 1.12);
    ctx.bezierCurveTo(w * .80, h * .78, seam + w * (.13 + .010 * open), h * .51, w * .67, h * .29);
    ctx.bezierCurveTo(w * .70, h * .10, w * .78, h * .02, w * (.87 + .011 * lean), -h * .12);
  });
  glow(ctx, seam + w * .12, h * .48, w * .22, h * .62, [[0, 'rgba(224,210,177,.19)'], [.55, 'rgba(213,200,168,.07)'], [1, 'rgba(213,200,168,0)']]);
  shape(ctx, [0, h * .58, w * .80, h * 1.04], [[0, 'rgba(41,46,40,.16)'], [.43, 'rgba(50,53,46,.31)'], [.75, 'rgba(91,91,76,.28)'], [1, 'rgba(130,124,101,0)']], () => {
    ctx.moveTo(-w * .12, h * .62);
    ctx.bezierCurveTo(w * .20, h * .49, w * .38, h * .58, w * .70, h * 1.12);
    ctx.lineTo(-w * .12, h * 1.12);
  });
}

// A small soft-focus drawing surface avoids large per-layer filters on phone displays.
let surface;
function soften(paint, ctx, w, h, t, edge=480, color='olive') {
  if (!surface) surface = document.createElement('canvas');
  const scale = Math.min(1, edge / Math.max(w, h));
  const sw = Math.max(1, Math.round(w * scale));
  const sh = Math.max(1, Math.round(h * scale));
  if (surface.width !== sw || surface.height !== sh) {surface.width = sw; surface.height = sh;}
  const small = surface.getContext('2d', {alpha:false});
  small.clearRect(0,0,sw,sh);
  paint(small,sw,sh,t,color);
  ctx.save();
  ctx.imageSmoothingEnabled=true;
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(surface,0,0,w,h);
  ctx.restore();
}
export function diffusion(ctx,w,h,t,color='olive'){soften(paintDiffusion,ctx,w,h,t,480,color);}
export function unfurling(ctx,w,h,t){soften(paintUnfurling,ctx,w,h,t);}

// Continuous refraction: broad light ridges and their shadows bend together,
// without joining separate cut-out planes. The small field has no random noise.
function flowingField(ctx,w,h,t){
  const image=ctx.createImageData(w,h), pixels=image.data;
  const drift=t*.18;
  for(let y=0;y<h;y++){
    const v=y/h;
    for(let x=0;x<w;x++){
      const u=x/w;
      const curve=.13*Math.sin(u*4.4+drift)+.045*Math.sin(u*7.2-drift*.6);
      const d1=v-(.36+curve), d2=v-(.70+curve*.65+.035*Math.sin(drift*.8));
      const light=29*Math.exp(-d1*d1/.014)+20*Math.exp(-d2*d2/.021);
      const shadow=12*Math.exp(-Math.pow(d1+.10,2)/.014)+8*Math.exp(-Math.pow(d2+.09,2)/.012);
      const volume=6*Math.sin(u*3+v*2-drift*.3);
      const vignette=12*Math.pow(Math.abs(u-.5)*2,2)+7*Math.pow(Math.abs(v-.5)*2,2);
      const l=light-shadow+volume-vignette, i=(y*w+x)*4;
      pixels[i]=59+l;pixels[i+1]=76+l*.96;pixels[i+2]=85+l*.88;pixels[i+3]=255;
    }
  }
  ctx.putImageData(image,0,0);
}
export function ripples(ctx,w,h,t){soften(flowingField,ctx,w,h,t,320);}
