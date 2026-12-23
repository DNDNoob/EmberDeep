// More everyday compounds and alloys (docs/voxel.md, "More compounds"). Data only; compounds.js adds them after its own rows and the elements.
// One row per line: formula | name | density g/cm3 | melts at | boils at | color | bond | flags
//   melt, boil: deg C, "-" where it breaks down first, has no single value, or could not be checked (never guessed)
//   bond: i ionic, n covalent network, c molecular, h hydrogen bonds
//   flags: a acid, f burns (fN: catches at N deg C), w a waxy or soft grip, k brittle crystal, p loose powder
// Each formula is the substance its bare atom ratio stands for, so there is one row per ratio: C2H4 is ethylene, never also polyethylene.
// Checked against the `chemicals` Python package (docs/licenses.md). Explosives, weapons, drugs and notorious poisons are left out on purpose:
// those compositions get the generic estimate.
export const ROWS=`
# oxides
Li2O|Lithium oxide|2.01|1438|2600|f2f2ee|i
Na2O|Sodium oxide|2.27|1132|-|ececdf|i
K2O|Potassium oxide|2.35|740|-|e8e2c4|i
Rb2O|Rubidium oxide|3.72|-|-|e6d890|i
Cs2O|Cesium oxide|4.65|495|-|d88a3a|i
BeO|Beryllium oxide|3.01|2578|-|eef0ee|i
SrO|Strontium oxide|5.1|2531|-|e6e6e0|i
BaO|Barium oxide|5.72|1973|2000|dcdcd2|i
B2O3|Boron oxide|2.55|450|1860|dfe8ec|n
FeO|Iron(II) oxide|6.0|1377|-|33312f|i
CoO|Cobalt(II) oxide|6.44|1830|-|4a5548|i
Co3O4|Cobalt(II,III) oxide|6.11|-|-|2a2a30|i
NiO|Nickel(II) oxide|6.72|1955|-|5e8a54|i
Cu2O|Copper(I) oxide|6.0|1244|-|9c3426|i
Ag2O|Silver oxide|7.2|-|-|3a3230|i
Au2O3|Gold(III) oxide|11.34|-|-|6a3a2a|i
PbO|Lead(II) oxide|9.53|887|1477|e8b23c|i
PbO2|Lead(IV) oxide|9.64|-|-|3c2c28|i
Pb3O4|Red lead|8.92|-|-|d84428|i
SnO|Tin(II) oxide|6.45|-|-|36343a|i
SnO2|Tin(IV) oxide|6.85|1630|-|e8e6da|i
Cr2O3|Chromium(III) oxide|5.22|2432|3000|3f7a46|i
CrO2|Chromium(IV) oxide|4.89|-|-|2a2c2c|i
MnO|Manganese(II) oxide|5.37|1839|-|5a7a4c|i
MnO2|Manganese dioxide|5.03|-|-|2e2a28|i|p
Mn2O3|Manganese(III) oxide|5.0|-|-|4a3830|i
V2O5|Vanadium pentoxide|3.36|681|-|e0902c|i
VO2|Vanadium dioxide|4.34|1545|-|30405a|i
Sc2O3|Scandium oxide|3.86|2489|-|f0f0ea|i
Y2O3|Yttrium oxide|5.03|2439|-|f0f0ea|i
ZrO2|Zirconia|5.68|2709|-|f4f2ea|i
HfO2|Hafnium oxide|9.68|2800|-|f0eee6|i
Nb2O5|Niobium pentoxide|4.6|1500|-|eeeade|i
Ta2O5|Tantalum pentoxide|8.2|1875|-|eeece4|i
MoO3|Molybdenum trioxide|4.7|802|1155|dfe6c0|i
MoO2|Molybdenum dioxide|6.47|-|-|4a3858|i
WO3|Tungsten trioxide|7.2|1472|-|d8d040|i
WO2|Tungsten dioxide|10.8|-|-|5a3c30|i
RuO2|Ruthenium dioxide|7.05|-|-|2c3048|i
ReO3|Rhenium trioxide|6.9|-|-|a02c38|i
Ga2O3|Gallium oxide|6.0|1807|-|ecece6|i
In2O3|Indium oxide|7.18|1912|-|e4dc80|i
GeO2|Germanium dioxide|4.25|1116|-|eeeeea|i
Sb2O3|Antimony trioxide|5.58|655|1425|f0f0ea|i
Bi2O3|Bismuth oxide|8.9|817|1890|e6d060|i
TeO2|Tellurium dioxide|5.9|733|1245|ececdc|i
La2O3|Lanthanum oxide|6.51|2304|-|f0f0ea|i
CeO2|Cerium dioxide|7.22|2480|-|eee6c4|i
Pr2O3|Praseodymium oxide|6.9|2183|-|c8d084|i
Nd2O3|Neodymium oxide|7.24|2233|-|b0b8dc|i
Sm2O3|Samarium oxide|7.6|2335|-|ece6c8|i
Eu2O3|Europium oxide|7.42|2350|-|f0ece4|i
Gd2O3|Gadolinium oxide|7.07|2420|-|f0f0ea|i
Tb2O3|Terbium oxide|7.91|2303|-|eeeee6|i
Dy2O3|Dysprosium oxide|7.81|2408|-|eeeedc|i
Er2O3|Erbium oxide|8.64|2418|-|e8b0b8|i
Yb2O3|Ytterbium oxide|9.2|2355|-|f0f0ea|i
ThO2|Thorium dioxide|10.0|3350|4400|e8e6de|i
UO2|Uranium dioxide|10.97|2847|-|3a3228|i
UO3|Uranium trioxide|7.3|-|-|d8862c|i
# nonmetal oxides
CO|Carbon monoxide|0.00125|-205|-191|d0d0d8|c|f600
SO2|Sulfur dioxide|0.0029|-75|-10|dcdcc0|c
SO3|Sulfur trioxide|1.92|17|45|e4e8ec|c
NO|Nitric oxide|0.00134|-164|-152|d4d4dc|c
NO2|Nitrogen dioxide|0.0021|-11|21|a8502a|c
N2O5|Dinitrogen pentoxide|2.0|-|-|eef0f4|c
P2O5|Phosphorus pentoxide|2.39|562|-|f2f2f0|n|p
P2O3|Phosphorus trioxide|2.13|24|173|e8e8e0|c
SeO2|Selenium dioxide|3.95|-|-|ececec|c
OF2|Oxygen difluoride|0.0024|-224|-145|e4e8b0|c
# sulfides, selenides
Li2S|Lithium sulfide|1.66|1372|-|ecead8|i
Na2S|Sodium sulfide|1.86|1172|-|e4d8a0|i
K2S|Potassium sulfide|1.74|948|-|d8b868|i
MgS|Magnesium sulfide|2.68|2226|-|d8c8b0|i
CaS|Calcium sulfide|2.59|2524|-|e4dcc8|i
BaS|Barium sulfide|4.3|2227|-|d0ccc0|i
Al2S3|Aluminum sulfide|2.02|1100|-|c8c4a8|i
SiS2|Silicon disulfide|2.04|1090|-|dcdccc|n
FeS|Iron(II) sulfide|4.7|1188|-|4a4238|i
CoS|Cobalt sulfide|5.45|1117|-|2e3038|i
NiS|Nickel sulfide|5.5|976|-|8a8450|i
CuS|Covellite|4.76|-|-|2c3c78|i|k
Cu2S|Chalcocite|5.6|1129|-|3a3c48|i
ZnS|Sphalerite|4.04|-|-|d8d0a0|i|k
Ag2S|Silver sulfide|7.23|825|-|2c2c30|i
SnS|Tin(II) sulfide|5.08|881|1210|3c3834|i
SnS2|Tin(IV) sulfide|4.5|-|-|d8b030|i
PbS|Galena|7.6|1113|1281|6c7080|i|k
Sb2S3|Stibnite|4.56|550|-|54585c|i|k
Bi2S3|Bismuth sulfide|6.78|850|-|48443c|i
MoS2|Molybdenite|5.06|-|-|585c68|n|w
WS2|Tungsten disulfide|7.6|-|-|484c58|n|w
TiS2|Titanium disulfide|3.37|-|-|b8983c|n|w
MnS|Manganese sulfide|3.99|1530|-|8a5a50|i
La2S3|Lanthanum sulfide|4.9|2110|-|d8b840|i
CuFeS2|Chalcopyrite|4.2|950|-|c8a838|i|k
CS2|Carbon disulfide|1.26|-112|46|e8e4b0|c|f100
ZnSe|Zinc selenide|5.42|1517|-|d8c03c|n
ZnTe|Zinc telluride|6.34|1295|-|8c4a3c|n
PbSe|Lead selenide|8.1|1078|-|686c74|i
PbTe|Lead telluride|8.16|924|-|7c8088|i
Bi2Te3|Bismuth telluride|7.74|573|-|8c8c94|n
# fluorides
LiF|Lithium fluoride|2.64|848|1673|f4f4f0|i
NaF|Sodium fluoride|2.78|996|1704|f2f2ee|i
KF|Potassium fluoride|2.48|858|1502|f2f0ec|i
RbF|Rubidium fluoride|3.2|795|1410|f0eeea|i
CsF|Cesium fluoride|4.64|703|1251|eeece8|i
MgF2|Magnesium fluoride|3.15|1263|2227|f0f4f4|i
CaF2|Fluorite|3.18|1418|2500|9a7cc8|i
SrF2|Strontium fluoride|4.24|1477|2460|f0f0ec|i
BaF2|Barium fluoride|4.89|1368|2260|eeeeea|i
AlF3|Aluminum fluoride|3.1|-|-|f0f0f0|i
ZnF2|Zinc fluoride|4.9|872|1500|eeeeee|i
CuF2|Copper(II) fluoride|4.23|836|-|c8dce0|i
FeF3|Iron(III) fluoride|3.87|-|-|9cc070|i
PbF2|Lead(II) fluoride|8.44|830|1293|e8e8e4|i
AgF|Silver fluoride|5.85|435|1159|d8b850|i
YF3|Yttrium fluoride|4.0|1155|-|eef0f0|i
UF4|Uranium tetrafluoride|6.7|1036|1417|4a8a50|i
UF6|Uranium hexafluoride|5.09|-|-|e8ece8|c
SF6|Sulfur hexafluoride|0.0062|-|-64|d8e0e4|c
CF4|Carbon tetrafluoride|0.0037|-184|-128|dce4e8|c
SiF4|Silicon tetrafluoride|0.0044|-90|-86|e0e4e0|c
BF3|Boron trifluoride|0.0028|-127|-100|e4e4e0|c
NF3|Nitrogen trifluoride|0.003|-207|-129|e0e4dc|c
XeF2|Xenon difluoride|4.32|129|-|f0f4f8|c
XeF4|Xenon tetrafluoride|4.04|117|-|f0f4f8|c
# chlorides
LiCl|Lithium chloride|2.07|610|1383|f2f2ee|i
RbCl|Rubidium chloride|2.76|724|1390|f0ecea|i
CsCl|Cesium chloride|3.99|646|1297|eeeae8|i
BeCl2|Beryllium chloride|1.9|415|482|e8eee8|c
MgCl2|Magnesium chloride|2.32|714|1412|f0f0ec|i
CaCl2|Calcium chloride|2.15|772|1935|f0eeea|i|p
SrCl2|Strontium chloride|3.05|874|1250|eeeeea|i
BaCl2|Barium chloride|3.86|961|1560|ececea|i
ScCl3|Scandium chloride|2.39|967|-|ecece8|i
YCl3|Yttrium chloride|2.61|721|1507|ececf0|i
LaCl3|Lanthanum chloride|3.84|858|-|ecece4|i
CeCl3|Cerium chloride|3.97|807|-|ecece0|i
NdCl3|Neodymium chloride|4.13|759|-|b898c8|i
AlCl3|Aluminum chloride|2.48|193|180|ecead0|c
TiCl3|Titanium(III) chloride|2.64|-|-|6a3a7a|i
TiCl4|Titanium tetrachloride|1.73|-24|136|e8ecd8|c
VCl3|Vanadium(III) chloride|3.0|-|-|7a3858|i
CrCl2|Chromium(II) chloride|2.88|815|1120|b8c4d0|i
CrCl3|Chromium(III) chloride|2.87|1152|1300|6a4a8a|i
MnCl2|Manganese(II) chloride|2.98|650|1190|e8b8b8|i
FeCl2|Iron(II) chloride|3.16|677|1023|a8b898|i
FeCl3|Iron(III) chloride|2.9|304|316|6a4a28|i
CoCl2|Cobalt(II) chloride|3.36|737|1049|4a68c0|i
NiCl2|Nickel(II) chloride|3.55|1009|-|c8b838|i
CuCl|Copper(I) chloride|4.14|423|1490|d8dcd0|i
CuCl2|Copper(II) chloride|3.39|-|-|9a6a28|i
ZnCl2|Zinc chloride|2.91|325|732|f0f0f0|i
GaCl3|Gallium chloride|2.47|78|201|ecece8|c
InCl3|Indium chloride|4.0|583|-|ecece4|i
GeCl4|Germanium tetrachloride|1.88|-50|87|e4e8e4|c
SnCl2|Tin(II) chloride|3.9|247|623|ececea|i
SnCl4|Tin(IV) chloride|2.23|-33|114|e8e8e4|c
PbCl2|Lead(II) chloride|5.98|501|950|ececec|i
SbCl3|Antimony trichloride|3.14|73|220|eeeee4|c
BiCl3|Bismuth chloride|4.75|234|441|ece8dc|i
AgCl|Silver chloride|5.56|455|1547|e4e4e8|i
AuCl3|Gold(III) chloride|4.7|-|-|c85828|i
PtCl2|Platinum(II) chloride|6.0|-|-|7a7a4a|i
PdCl2|Palladium chloride|4.0|679|-|7a3428|i
ZrCl4|Zirconium chloride|2.8|-|-|eeeeea|c
MoCl5|Molybdenum pentachloride|2.93|194|268|34343c|c
WCl6|Tungsten hexachloride|3.52|275|347|3c3450|c
UCl4|Uranium tetrachloride|4.72|590|791|4a7a4a|i
BCl3|Boron trichloride|0.0052|-107|13|e4e8dc|c
CCl4|Carbon tetrachloride|1.59|-23|77|e4ecf0|c
SiCl4|Silicon tetrachloride|1.48|-69|58|e4e8ec|c
# bromides, iodides
LiBr|Lithium bromide|3.46|550|1300|f0eee8|i
NaBr|Sodium bromide|3.2|747|1390|f0eeea|i
KBr|Potassium bromide|2.74|734|1435|eeece8|i
CsBr|Cesium bromide|4.43|636|1300|ecece8|i
MgBr2|Magnesium bromide|3.72|711|-|eeeae0|i
CaBr2|Calcium bromide|3.38|742|1815|eeeade|i
AlBr3|Aluminum bromide|3.2|98|255|e8dcc0|c
FeBr3|Iron(III) bromide|4.5|-|-|6a2c20|i
CuBr2|Copper(II) bromide|4.71|498|-|34302c|i
ZnBr2|Zinc bromide|4.5|402|-|ecece8|i
AgBr|Silver bromide|6.47|432|1502|e4e0b0|i
PbBr2|Lead(II) bromide|6.69|371|892|e8e8e0|i
LiI|Lithium iodide|4.08|469|1171|f0ecd8|i
NaI|Sodium iodide|3.67|661|1304|f0eee4|i
KI|Potassium iodide|3.12|681|1323|eeece4|i
CsI|Cesium iodide|4.51|632|1280|ecece4|i
MgI2|Magnesium iodide|4.43|634|-|e8e0d0|i
CaI2|Calcium iodide|3.96|783|1100|e8e4c8|i
CuI|Copper(I) iodide|5.67|591|1290|d8d0c0|i
ZnI2|Zinc iodide|4.74|450|-|ecece4|i
AgI|Silver iodide|5.68|558|1506|e4d860|i
PbI2|Lead(II) iodide|6.16|410|872|f0c820|i
# nitrides
Li3N|Lithium nitride|1.27|813|-|8a3c3c|i
Mg3N2|Magnesium nitride|2.71|-|-|b8b470|i
Ca3N2|Calcium nitride|2.67|1195|-|8a6440|i
AlN|Aluminum nitride|3.26|3000|-|c8ccd0|n
BN|Boron nitride|2.1|2967|-|f4f4f4|n|w
Si3N4|Silicon nitride|3.17|1900|-|6c7078|n
TiN|Titanium nitride|5.21|2947|-|c8a040|n
ZrN|Zirconium nitride|7.09|2952|-|c8b860|n
HfN|Hafnium nitride|13.8|3310|-|b8a860|n
VN|Vanadium nitride|6.13|2050|-|78684c|n
NbN|Niobium nitride|8.47|2050|-|6c6c70|n
TaN|Tantalum nitride|13.7|3090|-|585c60|n
CrN|Chromium nitride|5.9|-|-|605c58|n
GaN|Gallium nitride|6.1|-|-|d8d0a0|n
InN|Indium nitride|6.88|1100|-|5c4038|n
NH3|Ammonia|0.00073|-78|-33|e4ecf4|h
# carbides
B4C|Boron carbide|2.52|2350|3500|2c2c30|n
TiC|Titanium carbide|4.93|3067|-|5c6068|n
ZrC|Zirconium carbide|6.73|3532|-|60646c|n
HfC|Hafnium carbide|12.2|3900|-|64686c|n
VC|Vanadium carbide|5.77|2810|-|58585c|n
NbC|Niobium carbide|7.82|3600|-|6c5c78|n
TaC|Tantalum carbide|14.3|3880|-|8c7450|n
Cr3C2|Chromium carbide|6.68|1895|3800|70747c|n
Mo2C|Molybdenum carbide|9.18|2687|-|64686c|n
WC|Tungsten carbide|15.6|2785|6000|50545c|n
CaC2|Calcium carbide|2.22|2300|-|585450|i
Al4C3|Aluminum carbide|2.36|2100|-|a89c48|n
Fe3C|Cementite|7.69|1227|-|70747c|n
UC|Uranium carbide|13.6|2790|-|5c6058|n
# borides, silicides, phosphides and the like
TiB2|Titanium diboride|4.52|2920|-|848890|n
ZrB2|Zirconium diboride|6.1|3050|-|8c9098|n
MgB2|Magnesium diboride|2.57|-|-|54504c|n
LaB6|Lanthanum hexaboride|4.72|2715|-|6c3c70|n
CrB2|Chromium diboride|5.2|2200|-|787c84|n
Mg2Si|Magnesium silicide|1.99|1102|-|5a6080|n
MoSi2|Molybdenum disilicide|6.24|1900|-|8890a0|n
FeSi|Iron silicide|6.1|1410|-|8c9098|n
TiSi2|Titanium disilicide|4.0|1500|-|90949c|n
GaAs|Gallium arsenide|5.32|1238|-|5c5864|n
InP|Indium phosphide|4.81|1062|-|585458|n
GaP|Gallium phosphide|4.14|1457|-|c87c34|n
InSb|Indium antimonide|5.77|527|-|7c8088|n
# hydrides
LiH|Lithium hydride|0.78|689|-|dce0e4|i
NaH|Sodium hydride|1.39|-|-|d0d4d8|i|p
KH|Potassium hydride|1.43|-|-|ccd0d4|i|p
MgH2|Magnesium hydride|1.45|-|-|c8ccd0|i|p
CaH2|Calcium hydride|1.7|1000|-|bcc0c4|i
SrH2|Strontium hydride|3.26|1050|-|c0c0c0|i
BaH2|Barium hydride|4.16|1200|-|bcbcbc|i
AlH3|Aluminum hydride|1.48|-|-|c8cccc|i|p
TiH2|Titanium hydride|3.75|-|-|60605c|i|p
ZrH2|Zirconium hydride|5.6|-|-|585858|i|p
SiH4|Silane|0.0014|-185|-112|dce8f0|c|f50
B2H6|Diborane|0.0012|-165|-92|e0e8e8|c|f50
GeH4|Germane|0.0034|-165|-88|dce0e8|c|f300
# hydroxides
LiOH|Lithium hydroxide|1.46|473|-|f4f4f2|i
NaOH|Lye|2.13|323|1388|f4f6f8|i|k
KOH|Potash lye|2.04|406|1327|f2f4f6|i|k
RbOH|Rubidium hydroxide|3.2|385|-|eef0ee|i
CsOH|Cesium hydroxide|3.68|342|-|eeeee8|i
Mg(OH)2|Brucite|2.37|-|-|e8f0ec|i|w
Sr(OH)2|Strontium hydroxide|3.63|535|-|ececec|i
Ba(OH)2|Barium hydroxide|4.5|408|-|e8e8e8|i
Al(OH)3|Aluminum hydroxide|2.42|-|-|f0f2f4|i|p
Fe(OH)2|Iron(II) hydroxide|3.4|-|-|7a9a70|i|p
Co(OH)2|Cobalt hydroxide|3.6|-|-|c87890|i|p
Ni(OH)2|Nickel hydroxide|4.1|-|-|78b878|i|p
Cu(OH)2|Copper hydroxide|3.37|-|-|4aa8d8|i|p
Zn(OH)2|Zinc hydroxide|3.05|-|-|ececec|i|p
Pb(OH)2|Lead hydroxide|7.41|-|-|e8e8e8|i|p
Mn(OH)2|Manganese hydroxide|3.26|-|-|d8b8a8|i|p
Cr(OH)3|Chromium hydroxide|3.1|-|-|5a8a70|i|p
Sn(OH)2|Tin hydroxide|4.0|-|-|e4e4dc|i|p
La(OH)3|Lanthanum hydroxide|4.45|-|-|ecece8|i|p
# carbonates
Li2CO3|Lithium carbonate|2.11|723|-|f2f2ee|i
K2CO3|Potash|2.29|891|-|eeeeea|i|p
Rb2CO3|Rubidium carbonate|3.0|873|-|ececea|i
Cs2CO3|Cesium carbonate|4.07|-|-|eaeae8|i
MgCO3|Magnesite|2.96|-|-|ecece4|i
SrCO3|Strontianite|3.74|-|-|e4ecd8|i
BaCO3|Witherite|4.31|-|-|e4e4dc|i
MnCO3|Rhodochrosite|3.7|-|-|d86878|i
FeCO3|Siderite|3.96|-|-|a87c48|i
CoCO3|Cobalt carbonate|4.13|-|-|c86888|i
NiCO3|Nickel carbonate|4.39|-|-|88c888|i
CuCO3|Copper carbonate|4.0|-|-|48a890|i
ZnCO3|Smithsonite|4.43|-|-|c8dcd4|i
PbCO3|Cerussite|6.58|-|-|e4e4e0|i
Ag2CO3|Silver carbonate|6.08|-|-|d8d088|i
CdCO3|Otavite|5.03|-|-|e0d8c8|i
La2(CO3)3|Lanthanum carbonate|2.6|-|-|e8e8e4|i
KHCO3|Potassium bicarbonate|2.17|-|-|f0f0ee|i|p
NH4HCO3|Ammonium bicarbonate|1.59|-|-|f0f0f0|i|p
Cu3(CO3)2(OH)2|Azurite|3.77|-|-|2c50b0|i|k
# sulfates and sulfites
Li2SO4|Lithium sulfate|2.21|859|-|f0f0ee|i
Na2SO4|Sodium sulfate|2.7|884|-|f0f0ec|i
K2SO4|Potassium sulfate|2.66|1069|1689|eeeee8|i
MgSO4|Magnesium sulfate|2.66|-|-|f0f2f0|i|p
CaSO4|Anhydrite|2.96|1460|-|dcdce4|i
SrSO4|Celestine|3.96|1606|-|b8d0e8|i
BaSO4|Barite|4.49|1580|-|e8e4d8|i
Al2(SO4)3|Aluminum sulfate|2.67|-|-|eeeeee|i
MnSO4|Manganese sulfate|3.25|700|-|ecc8c8|i
FeSO4|Iron(II) sulfate|3.65|-|-|c8d8b8|i
Fe2(SO4)3|Iron(III) sulfate|3.1|-|-|d8cc9c|i
CoSO4|Cobalt sulfate|3.71|-|-|b85870|i
NiSO4|Nickel sulfate|4.01|-|-|b8c858|i
CuSO4|Dry copper sulfate|3.6|-|-|d4d8d0|i|p
Cu(SO4)(H2O)5|Blue vitriol|2.29|-|-|2868d8|i|k
ZnSO4|Zinc sulfate|3.8|-|-|eeeeee|i
Ag2SO4|Silver sulfate|5.45|660|-|e8e8e8|i
SnSO4|Tin(II) sulfate|4.15|-|-|e8e8e0|i
PbSO4|Anglesite|6.29|1087|-|e8e8e4|i
Mg(SO4)(H2O)7|Epsom salt|1.67|-|-|f4f6f6|i|k
Na2(SO4)(H2O)10|Glauber's salt|1.46|32|-|f0f4f4|i|k
Na2SO3|Sodium sulfite|2.63|-|-|ececea|i
KAl(SO4)2(H2O)12|Alum|1.76|92|-|eef2f4|i|k
(NH4)2SO4|Ammonium sulfate|1.77|-|-|ececea|i
# nitrates and nitrites
LiNO3|Lithium nitrate|2.38|253|-|f0f0ee|i
NaNO3|Sodium nitrate|2.26|307|-|f0f0ec|i|k
KNO3|Saltpeter|2.11|334|-|eeeee6|i|k
CsNO3|Cesium nitrate|3.66|414|-|ecece8|i
Mg(NO3)2|Magnesium nitrate|2.3|-|-|ececec|i
Ca(NO3)2|Calcium nitrate|2.5|561|-|ecece8|i
Sr(NO3)2|Strontium nitrate|2.99|570|-|ececea|i
Ba(NO3)2|Barium nitrate|3.24|590|-|e8e8e4|i
Al(NO3)3|Aluminum nitrate|1.72|-|-|ececf0|i
Cu(NO3)2|Copper nitrate|3.05|-|-|3890c8|i
Zn(NO3)2|Zinc nitrate|2.07|-|-|ececec|i
Fe(NO3)3|Iron(III) nitrate|1.7|-|-|c8b8d0|i
Co(NO3)2|Cobalt nitrate|2.49|-|-|b84c60|i
Ni(NO3)2|Nickel nitrate|2.05|-|-|58a868|i
Pb(NO3)2|Lead nitrate|4.53|-|-|e8e8e8|i
AgNO3|Silver nitrate|4.35|212|-|e8ecf0|i|k
NaNO2|Sodium nitrite|2.17|284|-|f0eed8|i
KNO2|Potassium nitrite|1.92|438|-|ece8c8|i
# phosphates, acetates and other salts
Li3PO4|Lithium phosphate|2.46|1205|-|f0f0ee|i
Na3PO4|Sodium phosphate|2.54|1583|-|f0f0ec|i
K3PO4|Potassium phosphate|2.56|1340|-|ecece8|i
Ca3(PO4)2|Bone ash|3.14|1670|-|ece8dc|i|p
Mg3(PO4)2|Magnesium phosphate|3.0|1184|-|ecece8|i
AlPO4|Aluminum phosphate|2.56|1800|-|ecece8|i
FePO4|Iron(III) phosphate|2.87|-|-|d8c8a8|i
Ca5(PO4)3OH|Hydroxyapatite|3.16|1670|-|e8e0cc|i
Ca5(PO4)3F|Apatite|3.19|1644|-|68a8a0|i
NH4Cl|Sal ammoniac|1.53|-|-|f0f0f0|i|p
NH4F|Ammonium fluoride|1.01|-|-|ececec|i
NH4Br|Ammonium bromide|2.43|-|-|ececea|i
NaCH3COO|Sodium acetate|1.53|328|-|f0f0ee|i
Ca(CH3COO)2|Calcium acetate|1.5|-|-|ecece8|i
CaC2O4|Calcium oxalate|2.2|-|-|e4e4e0|i|p
Na2B4O7(H2O)10|Borax|1.73|75|-|f0f0ec|i|k
NaAlO2|Sodium aluminate|2.63|1650|-|ececec|i
Na2WO4|Sodium tungstate|4.18|698|-|ececec|i
CaWO4|Scheelite|6.06|1620|-|d8c488|i|k
PbCrO4|Crocoite|6.3|844|-|e86c18|i|k
CaTiO3|Perovskite|3.98|1975|-|4c3c30|i
BaTiO3|Barium titanate|6.02|1625|-|e0dccc|i
SrTiO3|Strontium titanate|5.11|2080|-|e8ecf0|i
LiNbO3|Lithium niobate|4.65|1253|-|e8ecf0|i
FeTiO3|Ilmenite|4.72|1365|-|343034|i
FeCr2O4|Chromite|4.8|2150|-|2c2824|i
MgAl2O4|Spinel|3.6|2135|-|c84868|i
ZnFe2O4|Franklinite|5.3|-|-|302c2c|i
FeWO4|Ferberite|7.5|-|-|342c28|i
# silicates and minerals
Li2SiO3|Lithium silicate|2.52|1201|-|ececec|n
Na2SiO3|Water glass|2.61|1089|-|dce8ec|i
K2SiO3|Potassium silicate|2.5|976|-|dce8e8|i
MgSiO3|Enstatite|3.2|-|-|a8a478|n
CaSiO3|Wollastonite|2.92|1540|-|e8e4dc|n
Ca2SiO4|Larnite|3.28|2130|-|c8c4bc|n
Fe2SiO4|Fayalite|4.3|1205|-|5c5430|n
ZrSiO4|Zircon|4.6|-|-|a85c3c|n
Al2SiO5|Kyanite|3.61|-|-|5888c8|n
Al6Si2O13|Mullite|3.17|1840|-|e4e0d8|n
NaAlSi3O8|Albite|2.62|1118|-|ececec|n
CaAl2Si2O8|Anorthite|2.73|1553|-|d8d8d0|n
NaAlSi2O6|Jadeite|3.34|-|-|58a070|n
CaMgSi2O6|Diopside|3.3|1391|-|7ca868|n
Be3Al2Si6O18|Beryl|2.7|-|-|48b878|n
Al2SiO4F2|Topaz|3.5|-|-|e8b460|n
Mg3Si2O5(OH)4|Serpentine|2.6|-|-|6c8c58|n|w
Al2Si4O10(OH)2|Pyrophyllite|2.8|-|-|dcd8c0|n|w
LiAlSi2O6|Spodumene|3.15|1423|-|d8c0d0|n
Mg3Al2Si3O12|Pyrope|3.6|-|-|982c38|n
Fe3Al2Si3O12|Almandine|4.3|-|-|782030|n
Ca3Al2Si3O12|Grossular|3.6|-|-|b8a048|n
Ca2Mg5Si8O22(OH)2|Tremolite|3.0|-|-|d8dcd4|n
AlO(OH)|Boehmite|3.0|-|-|e4dcd0|i
# acids
HCl|Hydrogen chloride|0.0016|-114|-85|dce8e0|c|a
HBr|Hydrogen bromide|0.0036|-87|-67|e4dcd0|c|a
HI|Hydrogen iodide|0.0057|-51|-35|e0d4e0|c|a
H2SO4|Sulfuric acid|1.83|10|337|e8e8d8|h|a
H2SO3|Sulfurous acid|1.03|-|-|e4e8d8|h|a
HNO3|Nitric acid|1.51|-42|83|ece4b0|h|a
H3PO4|Phosphoric acid|1.83|42|-|e8ecec|h|a
H3BO3|Boric acid|1.44|171|-|f4f4f4|h|a
CH2O2|Formic acid|1.22|8|101|e8ecf0|h|af520
C6H8O7|Citric acid|1.66|153|-|f4f4ec|c|af400
C4H6O6|Tartaric acid|1.79|170|-|f0f0e8|c|af400
# fuels, solvents and other simple organics
C2H6|Ethane|0.00136|-183|-89|c4dcff|c|f515
C3H8|Propane|0.002|-188|-42|c8dcf8|c|f470
C4H10|Butane|0.0027|-138|-1|ccdcf4|c|f405
C2H4|Ethylene|0.00125|-169|-104|d0e0f0|c|f450
C3H4|Propyne|0.0018|-103|-23|d0dcec|c|f340
C2H2|Acetylene|0.0011|-81|-84|dce4f0|c|f305
C5H12|Pentane|0.626|-130|36|e8ecd8|c|f260
C6H14|Hexane|0.655|-95|69|e8e8d4|c|f225
C7H16|Heptane|0.684|-91|98|e8e8d0|c|f204
C8H18|Octane|0.70|-57|126|e8e4c8|c|f206
C9H20|Nonane|0.72|-53|151|e8e4c4|c|f205
C10H22|Decane|0.73|-30|174|e8e0c0|c|f210
C12H26|Dodecane|0.75|-10|216|e4dcb8|c|f205
C7H8|Toluene|0.87|-95|111|e8ecec|c|f480
C10H8|Naphthalene|1.16|80|218|f0f0f0|c|f526
CH4O|Methanol|0.79|-98|65|e0ecf4|h|f460
C2H6O|Ethanol|0.789|-114|78|e4ecf0|h|f365
C3H8O|Isopropyl alcohol|0.786|-89|82|e4f0f4|h|f399
C4H10O|Butanol|0.81|-89|118|e8ecec|h|f343
C2H6O2|Antifreeze|1.11|-13|197|78d8b0|h|f398
C3H8O3|Glycerol|1.26|18|290|ecece4|h|f370
C3H6O|Acetone|0.784|-95|56|e8f0f0|c|f465
C4H8O2|Ethyl acetate|0.90|-84|77|e8ece0|c|f426
C6H12O6|Glucose|1.54|146|-|f8f4e8|c|f400
CH4N2O|Urea|1.32|133|-|f0f0ec|c
C18H36O2|Stearic acid|0.94|69|371|f4f0e0|c|f395w
CH2Cl2|Dichloromethane|1.33|-97|40|e4ecf0|c
CH3Cl|Chloromethane|0.0023|-98|-24|dce4e4|c|f620
C2Cl4|Tetrachloroethylene|1.62|-22|121|e4e8ec|c
C2F4|Tetrafluoroethylene|0.0045|-142|-76|e8ecec|c
`;

// alloys: name | atom counts for the recipe | atom fraction ranges that count as it | density | melts at | color
export const ALLOY_ROWS=`
Solder|Sn13 Pb7|Sn.55-.8 Pb.2-.45|8.4|183|b8bcc0
Pewter|Sn92 Sb6 Cu2|Sn.85-.96 Sb.02-.1 Cu.005-.06|7.3|240|a8a8a4
Cupronickel|Cu3 Ni1|Cu.6-.9 Ni.1-.4|8.9|1170|c8b8a8
Constantan|Cu11 Ni9|Cu.45-.599 Ni.401-.55|8.9|1260|bcb0a0
Monel|Ni2 Cu1|Ni.55-.72 Cu.28-.45|8.8|1300|b8b4a8
Nichrome|Ni4 Cr1|Ni.6-.89 Cr.11-.4|8.4|1400|b4b4b8
Invar|Fe16 Ni9|Fe.6-.68 Ni.32-.4|8.1|1430|a0a4a8
Permalloy|Ni4 Fe1|Ni.72-.85 Fe.15-.28|8.7|1450|b0b0b0
Ferrochrome|Fe1 Cr2|Cr.6-.75 Fe.25-.4|6.8|1580|9ca4ac
Ferrosilicon|Fe1 Si3|Si.65-.8 Fe.2-.35|3.0|1300|8c929c
Ferromanganese|Fe1 Mn4|Mn.7-.85 Fe.15-.3|7.3|1250|8c8484
Cast iron|Fe9 C1 Si1|Fe.75-.9 C.05-.18 Si.02-.08|7.2|1200|54565c
Sterling silver|Ag9 Cu1|Ag.82-.93 Cu.07-.18|10.4|893|e4e2dc
Electrum|Au1 Ag1|Au.3-.7 Ag.3-.7|14.0|1030|e8d878
Rose gold|Au3 Cu2|Au.45-.7 Cu.3-.55|14.5|900|e8a880
White gold|Au3 Pd1|Au.6-.85 Pd.15-.4|16.5|1200|e0dcc8
Billon|Cu4 Ag1|Cu.65-.9 Ag.1-.35|9.2|900|c8a890
Duralumin|Al93 Cu4 Mg3|Al.9-.97 Cu.01-.06 Mg.005-.05|2.8|640|c4ccd4
Silumin|Al7 Si1|Al.8-.92 Si.08-.2|2.65|577|c0c4cc
Magnalium|Al4 Mg1|Al.6-.9 Mg.1-.4|2.5|600|d0d4d8
Aluminum-lithium|Al9 Li1|Al.85-.95 Li.05-.15|2.55|600|c8ccd0
Elektron|Mg9 Al1|Mg.85-.95 Al.05-.15|1.8|600|c4c8c4
Zamak|Zn9 Al1|Zn.85-.94 Al.06-.15|6.6|381|a8b0b8
Nitinol|Ni1 Ti1|Ni.45-.55 Ti.45-.55|6.45|1310|a8a4a0
Titanium 6-4|Ti43 Al5 V2|Ti.8-.9 Al.07-.13 V.02-.06|4.43|1650|9c9890
Sodium-potassium|Na1 K2|Na.2-.5 K.5-.8|0.87|-13|c8c4cc
Galinstan|Ga7 In2 Sn1|Ga.62-.8 In.12-.25 Sn.06-.16|6.44|-19|c4ccd8
Gallium-indium|Ga5 In1|Ga.75-.9 In.1-.25|6.25|15|c0c8d4
Wood's metal|Bi5 Pb3 Sn1 Cd1|Bi.4-.55 Pb.2-.35 Sn.08-.18 Cd.08-.16|9.7|70|a8a0a8
Field's metal|Bi6 In10 Sn3|Bi.25-.38 In.45-.58 Sn.12-.22|7.9|62|b4acb4
Rose's metal|Bi4 Pb2 Sn3|Bi.38-.5 Pb.18-.28 Sn.28-.4|9.3|95|aca4ac
Alnico|Fe7 Al2 Ni2 Co3|Fe.35-.6 Al.08-.25 Ni.1-.2 Co.1-.3|7.3|1500|70747c
Neodymium magnet|Nd2 Fe14 B1|Nd.08-.16 Fe.75-.86 B.03-.09|7.5|1150|8c909c
Samarium cobalt|Sm1 Co5|Sm.12-.2 Co.8-.88|8.4|1300|989ca8
Stellite|Co6 Cr3 W1|Co.5-.7 Cr.2-.35 W.03-.12|8.4|1300|a0a8b0
Platinum-iridium|Pt9 Ir1|Pt.8-.95 Ir.05-.2|21.5|1800|d8d8dc
Mischmetal|Ce2 La1 Nd1|Ce.35-.65 La.15-.4 Nd.1-.3|6.7|900|a8a898
`;
