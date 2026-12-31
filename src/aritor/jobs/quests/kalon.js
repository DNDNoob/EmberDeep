// each rising is timed at the gadoscope on the college roof and written down at the log desk beside it (spots.js roof)
const time=(say,newDay=true)=>({kind:'find',at:'roof:scope',newDay,hours:[0,1],text:'Time Kalon\'s rising at the gadoscope on the college roof, at sunset or dusk',say});
const hard={kind:'check',skill:'science',dc:10,thing:'light:#cfe0ff',fail:'The image swims in the glass. Nothing you could honestly write down.'};
const log=say=>({kind:'find',at:'roof:desk',text:'Write it in the log at the desk',say});
export default {id:'kalon',title:'Kalon\'s reluctance',tier:'Gold',giver:'scholar',side:true,rewards:{skill:'science'},
  paper:'Assistant wanted for patient observation, several visits. Bring eyes. Tegason, scholar, College Quarter.',
  steps:[
    {kind:'talk',who:'scholar',text:'Ask Tegason what needs watching',say:'Kalon is late. Up on the college roof: time each rising with the gadoscope and write it down. Three days, at least. One day is an opinion.'},
    time('Kalon clears the roofs a moment after the old tables say.',false),
    log('First entry: a moment late.'),
    time('Later again than the tables, and the glass will not make Kalon one bit larger.'),
    log('Second entry: later still.'),
    {...time('Later yet. You turn the glass on the sky and it magnifies nothing: the veil.'),...hard},
    log('Third entry. Year on year, Kalon takes longer.'),
    {kind:'talk',who:'scholar',text:'Bring Tegason the log',say:'A little later each year. So it is not my eyes. And you have met the veil: no glass makes anything up there bigger. Nobody knows why.'},
  ]};
