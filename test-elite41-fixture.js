const rows=Array.from({length:287},(_,i)=>[Math.floor(i/7)+1,i%7+1,i%7,7,8,9]);
const fixture={digest:'191d17ae198659cc08b11408d37aaa74abbfda50e6b24e516273a243c0cddc3b',dict:['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday','Test phase','6x100m @80%. Rest: 6 min.','Clean 4x2. Rest: 3 min.'],days:rows,notes:Array(41).fill(['test'])};
module.exports={contextFor:async()=>({}),run:async(c,fn)=>require('./server/lib/elite41').withMaster(fixture,fn)};
