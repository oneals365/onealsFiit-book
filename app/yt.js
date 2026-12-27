// Ripped 2 Shredz 128.0: exercise videos (YouTube) open in a window inside the app with a Close button.
// Before, the app's own page was replaced by YouTube and the phone's back button closed the whole app.
// Close, or the phone's back button, returns to the exercise that was open.
(function(){
const N=()=>window.NativeSync||{};
function openVideo(url,title){
 if(N().openWeb){try{N().openWeb(url,title||'Exercise video');return}catch(e){}}
 const w=window.open(url,'_blank');if(!w)window.location.href=url;   // a plain browser
}
window.r2sOpenVideo=openVideo;
openYouTubeDemo=function(name){
 const x=EXERCISES.find(e=>e.name===name);
 if(x&&x.video&&/^https?:\/\//i.test(x.video)){openVideo(x.video,name);return}
 openVideo('https://m.youtube.com/results?search_query='+encodeURIComponent(name+' exercise proper form demo'),name+' on YouTube');
};
})();
