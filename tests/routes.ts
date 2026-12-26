/** One way through every chapter, in the short notation of goals.ts. Recorded by route.ts, replayed by routes.test.ts. */
export const ROUTES: Record<string, { room: string; abilities: string[]; goals: string[] }> = {
  sea: {
    room: 'strand', abilities: [],
    goals: `@22,11/ws K0@11,14/w >mole
      W K0@8,11/w ^12,13&K0@8,11/w K1@28,12&K0@8,11/w @31,9&+a/w >hafen
      W K0@25,21/w @8,9 +sea:tide/w W @25,12/w @33,8/w +quay >wrack
      -sea:tide/w K1@18,17/w +sea:tide/w K1@24,9/w K1@29,9/w -sea:tide/w K0@16,17/w @34,17/w >zisterne
      W +calm @2,13/w W @37,14 ^36,17 ^26,17 ^20,17 ^14,17 ^8,17 @1,18 >strahl
      W a:jet W >hafen
      W @10,18/w @14,16/w @11,14/w @14,12/w @8,9/w W&@1,9 @17,7/w @7,5/w @14,3/w >leuchtturm/w W K0@4,18/w K0@19,18/w @21,10/w @8,10/w +sea:light >hafen W
      +sea:tide @25,12/w @33,8/w >wrack +sea:tide @26,7/w @22,5/w @15,2/w >garten W @10,17/w -x/i K0@7,19/i K0@13,20/w K0@24,20/w W&K0@24,20 @27,17/w @28,15/w K1@32,15/w @34,16/w K1@32,13/w +c
      >pumpwerk W K0@17,13 +k +m K0@27,8 -m +sea:flow >garten >wrack >hafen W @10,18 @8,9 W&@1,9
      +sea:tide >mole @33,8 >riff @6,5/w W&@1,5 @4,8/w K0@7,5/ws +sea:tide K0@28,6&+sea:tide/w -sea:tide/w +r W&+r W&@9,9&+r ^31,3&+r/s @33,17&+r W&@29,18&+r @36,18&+r/w @36,11/s +sea:moon/s
      >mole >strand W >grotte W&@40,14 +chase/w ^10,35/w @11,32/w @20,24/ws ^9,20/w @12,13/w @22,9/w @12,8/w @3,5/w >erinnerung/w W +sea:end`.split(/\s+/),
  },
  glacier: {
    room: 'moraene', abilities: ['jet'],
    goals: `@16,11/wi K2@31,11/wi >see W @33,13/w @37,11/w @42,15 >stollen W @16,12/w W @16,12/w +c2/w K1@26,15/w @28,12/w >kluft/i W a:ram
      @24,11/i K0@16,12/i K0@13,12/i @23,10/w @25,12/w K1@14,12/i @8,12/i >tiefeis >see @42,15 >stollen
      W @28,12/w @33,15/i >rutsche W @15,15/i W K0@28,16/i @33,6/w @42,4 @37,2 >gipfel
      W @5,18/w W K2@18,19/i K1@30,18/i @32,15/w @37,11/w W K0@21,10/i @13,10/i ^8,3 +glacier:sun/s >spiegel W
      K1@21,7/w @11,6/w K0@16,11/i @7,23 W @20,23 K2@30,23/w +glacier:d1 >kammer
      W K1@20,24/i W @34,14 K2@16,24/w W @32,14 +up @34,7 W @16,6/i +glacier:d2/i W @36,23 @12,23 +glacier:hatch >see
      W >moraene +a @18,11 @23,7 K4@19,11/w +glacier:d3 >see @23,15 >tiefeis W K0@15,18/i K1@22,17/w +l1 K1@20,17/w K2@22,17/iw +l2 >schmelze
      W&@41,17 W&@32,8 @20,6/s K2@13,6/w +a/w >lichtspiel W K0@30,17/wi W&@20,9/ws K1@23,9/wi W&@20,9 -v&K2@16,16 +v/w @34,9/w @38,9/w +glacier:melt/w @36,16 @28,16 @8,16 >schmelze/s ^10,15 @14,17&W
      @32,8&W @20,6/s K2@13,6/w +m/w @19,9&K0@16,8~&K1@23,8~/w K0@7,8~/w -m/w K0@4,9/w +m/w @25,9/w K1@18,8~/w K1@12,8~/w K1@7,8~/w -m/w K1@5,9&K0@4,9 >herz
      W @24,17/i @10,17 +glacier:end`.split(/\s+/),
  },
  clouds: {
    room: 'aufstieg', abilities: ['jet', 'ram'],
    goals: `@13,15/w @19,13/w @25,11/w @31,11/w W >warte W @11,17/w @11,13/w @17,9/w @2,21/w W
      @7,21/w +clouds:wind/w >windkanal K0@29,11/w @33,11/w @38,11/w W @38,7 -clouds:wind/w W ^34,5/s +clouds:c1/i @5,11 >warte W&@2,21
      @12,21/w @17,31/w >rohre W @18,14/s W +x W @18,14 W >nest @32,13 W a:hover W @20,13 W @3,13 >insel @9,29 K0@13,29/w W&@32,29 K0@13,29 +u @13,11 +v W&@32,29 K0@14,29/w K0@17,20~/w K0@27,8 @20,29 W @14,29/w +clouds:rain/s W @25,8/w @20,29 W&@32,29 @13,11 @10,5 >warte W&@2,21
      @17,9/w >lichtweg W&@38,19 K0@35,13 +s @31,12 W&@30,19 ^20,16/s ^12,16/s ^4,16/s ^2,10/s +clouds:c3/s >warte W&@2,21
      +clouds:wind @17,9/w >gewitter W +gate/wi @36,16 >amboss W @11,39/w @14,37/w @19,36/w ^19,21 W @4,17 ^4,6 +clouds:c2 @4,18 W&@16,20 @19,36 W&@3,41 >gewitter W&@41,19 @36,16 @3,19&W >warte W&@2,21
      @17,9/w >auge @20,27 W +w +p @8,27/i @3,22 @5,16 W @15,12/w @27,12 W&@32,16 @31,14 @31,5 W @18,5 >wort W +clouds:end`.split(/\s+/),
  },
  question: {
    room: 'tiefgang', abilities: ['jet', 'ram', 'hover'],
    goals: `+a/w K0@10,11/w @16,8/w @20,16/w +b928/i @20,16/wi W K1@32,17/i @38,16 W @45,14/w ^45,11 ^45,4 @50,5 >stufen @11,7/w @18,6/w @25,7/w W @35,16 W
      @3,21/i @8,21 W @14,21/s @34,21/wi W >kreuzweg
      W >becken @18,5/w @10,9/w +s/w W&@11,9 @1,9/w K1@9,9~/w K1@14,20/w K1@19,20/w -s/w +s/w @1,9/w K0@8,9~/w -s/w @17,9/w +question:pump/w >kreuzweg
      @10,25/w K0@6,25~/w -fl/w K0@6,26/w W&@2,25&K0@6,26/w >kreuzweg&^3,12/s >esse/ ^26,25/ @26,28/ W&@29,27/w K0@37,28/wi W K1@9,27/w W @11,27 =9,7&Fs/s @13,8 W +w ^32,4/s +question:steam/s >kreuzweg
      W&@3,25 +fl/w @13,25/w @26,27/w W&@31,25 >firn W K0@30,28/i @36,22 K1@34,28 W&@20,27 @40,13 W @26,13 W K2@16,14&K3@23,13/iw W&K3@23,13 K3@14,13~&+c K3@9,14 W @3,13 +question:ice/i >kreuzweg
      W&@31,25 >becken @25,20/w K3@27,21/iw W @25,20 K4@21,20/w @31,20 +u/w K2@37,11~/w -u/w +question:water/w W @31,20/w @28,20/w @24,20/w >kreuzweg W&@31,25 >frage
      D0.0 D0.1 D0.2 D0.3 D0.4 D0.5 D1.0 D1.1 D1.2 D1.3 D1.4 D1.5 D1.6 D1.7 D2.0 D2.1 D2.2`.split(/\s+/),
  },
};
