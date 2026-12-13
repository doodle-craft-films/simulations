// COPY for the film (SIM, 2026-12-12) of rough/talent-vs-luck/planet/duel.c. Two changes, the simulation untouched:
//   THREADS=n caps the worker threads (default 9 as before; the film runs use 4, the Mac overheats);
//   PREC=1 in the one-future mode prints exact money (%.17g) and each build's golds, storms and house after every gust;
//   BEATF=file (with BUILDS): per future a uint16 mask, bit c set when build c beats the opponent (duel.c's own better()).
// duel.c - "beat the Rich Kid" on planet 19, in every one of the 1,048,576 futures (2026-12-10, LEAD).
// The writing-studio arc (a Rich Kid who starts 10x richer; challengers with one trait each, then fused traits; then
// God Mode) rebuilt on our planet: the same wind, gold and storms as world.c / contest.c, but money is a real number,
// so a trait can change what a ball or a storm does. Bit-identical to contest.c when nobody has a trait (checked with HOUSES).
//
// Traits (a build is a string of letters):
//   P prodigy : the planet's longest net (talent no. 1's reach) instead of the median net
//   G gambler : a golden ball TRIPLES the money (x3), a storm takes THREE QUARTERS (x0.25)
//   S shield  : a golden ball gives x1.6 (part of every win pays for the shield), a storm takes only a QUARTER (x0.75)
//   H hustler : runs after balls: gold reach x HG (default 1.5), storm radius x HR (default 1.15), and the running costs
//               1% of her money a year (x0.99^2 per two-year gust)
//   R rich    : starts with 10x the money ($100,000 instead of $10,000)
//   (no letter) an ordinary person with the median net
// A shack can't lose more: money never drops below $312.50 (the 0-floor house of contest.c).
//
// DUEL mode: BUILDS="R,P,G,S,H,HS,HG,PG,PH,PHS,PHG,RG" [ROT=0..K-1] [SAMPLE=1] ./duel 20
//   build i lives in house HL[(i+ROT)%K] (K average houses); run every ROT and add the counts up, so every build lives in
//   every house once and no build gets a luckier house. The FIRST build is the opponent (the Rich Kid): every other
//   build is compared with it in the same future (same wind, same gold, same storms).
//   OUTF=file: per future, each build's money as float32 (for showcase futures).
// GOD mode: GOD=0|1|2|3 [GEVERY=4] [NRICH=50] ./duel 20   (no BUILDS: the planet's own 1,000 people, with their own nets)
//   every GEVERY gusts (not after the last) the hand from the sky gives away the same budget (the planet's total starting
//   money, $10M, split over the rounds): 1 = the richest quarter, 2 = a random quarter, 3 = everyone the same.
//   NRICH people (every 20th by house) start rich (x10) in every policy.
// clang -O3 -march=native -ffp-contract=off duel.c -o duel
#include <math.h>
#include <pthread.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define N 1000
#define MO 400
#define SUB 160
#define C 20
#define MAXB 16
static double TH=.50,AM=.75,FR=5,HG=1.5,HR=1.15,HDRAG=.9801,MINM=312.5;static int GU=20,GOD=0,GEVERY=4,NRICH=0;
static int SP,GOLD,CLOUD,M;static double RB,PH[40],H[N][3],RE[N];static int WHO[N],PLACE[N];static double(*SPN)[3];
static uint16_t*CL[C*C*C];static uint16_t CN[C*C*C];
static int NB=0,BP[MAXB];static char BN[MAXB][8];                       // builds: person index (= first house) and name
static double GM[N],SM[N],GR[N],SR[N],DR[N],M0[N];static char RICHP[N];  // per person: gold x, storm x, gold reach x, storm radius x, drag per gust, start money
static double sn(double x){double k=floor(x/6.283185307179586+.5);x-=k*6.283185307179586;if(x>1.5707963267948966)x=3.141592653589793-x;else if(x<-1.5707963267948966)x=-3.141592653589793-x;
  double y=x*x;return x*(1+y*(-1./6+y*(1./120+y*(-1./5040+y*(1./362880+y*(-1./39916800+y*(1./6227020800.)))))));}
static double cs(double x){return sn(x+1.5707963267948966);}
typedef struct{double p[MO][3];double m[N],area[N];uint16_t in[N];uint32_t hist;int ng,nc;uint8_t gc[MAXB],sc[MAXB];double cost;int balls,caught;double peak[MAXB];int mh[MAXB];}W;
static void wind(const double*p,int k,int d,double*c,double*s){double z=p[d?0:1],t=TH*(1+AM*sn(FR*z+PH[k*2+d]))/SUB;*c=cs(t);*s=sn(t);}
static int bidx[N];  // person -> build index or -1
#define DW 720
#define DH 360
static __thread double*TD=0;static __thread double CW=1;static int DENS=0,NOCATCH=0,SOLO=-1;   // SOLO=house: only that house can catch or be hit (is its luck the wind, or the others?)   // NOCATCH: nobody catches anything (the picture of the wind itself)   // DENS=file: where the gold and the storms travel, summed over every future (weighted by how many futures share each path)
static int NBR[N][6];static char MV[MAXB];static unsigned ANYS=0;   // ANY="1,2,3": the 'at least one beats him' count uses only these builds   // the 6 nearest houses; build c has the Mover's rule (M: after a gust with nothing caught, swap houses with a random neighbour)
static uint32_t hsh(uint32_t x){x^=x>>16;x*=0x7feb352d;x^=x>>15;x*=0x846ca68b;x^=x>>16;return x;}
static double PCATCH[N];  // chance mode: a golden ball dropped just above your house; you catch it if it lands inside your net (area ratio to the genius's net)
static void godChance(W*w,int k){int r=k/GEVERY;   // GOD 5 = the richest quarter, 6 = a random quarter, 7 = everyone once (a fixed quarter each round)
  static __thread double t[N];double th=-1;int eq=0;
  if(GOD==5){for(int i=0;i<N;i++)t[i]=w->m[i];int lo=0,hi=N-1,kk=N-250;while(lo<hi){double pv=t[(lo+hi)/2];int i=lo,j=hi;while(i<=j){while(t[i]<pv)i++;while(t[j]>pv)j--;if(i<=j){double x=t[i];t[i]=t[j];t[j]=x;i++;j--;}}if(kk<=j)hi=j;else if(kk>=i)lo=i;else break;}
    th=t[kk];int n=0;for(int i=0;i<N;i++)n+=w->m[i]>th;eq=250-n;}
  uint32_t s=hsh(w->hist*2654435761u^(uint32_t)k*40503u);
  for(int i=0;i<N;i++){int pick;
    if(GOD==5){pick=w->m[i]>th;if(!pick&&w->m[i]==th&&eq>0){pick=1;eq--;}}
    else if(GOD==6)pick=(hsh(s^(uint32_t)i*2246822519u)&3)==0;
    else pick=(int)(hsh((uint32_t)i*2654435761u+7u)&3)==(r&3);
    if(!pick)continue;w->balls++;
    double u=(hsh(s^0x9e3779b9u^(uint32_t)i*362437u)>>8)*(1.0/16777216.0);
    if(u<PCATCH[i]){w->m[i]*=GM[i];w->caught++;}}}
static void god(W*w,int k){if(GOD>=5){godChance(w,k);return;}
  int R=(GU-1)/GEVERY;double B=1e7/R;   // the planet's total starting money ($10M), split evenly over the rounds
  if(GOD==3){for(int i=0;i<N;i++)w->m[i]+=B/N;return;}
  static __thread double t[N];
  if(GOD==1){for(int i=0;i<N;i++)t[i]=w->m[i];  // the 250th richest: quickselect
    int lo=0,hi=N-1,kk=N-250;while(lo<hi){double pv=t[(lo+hi)/2];int i=lo,j=hi;while(i<=j){while(t[i]<pv)i++;while(t[j]>pv)j--;if(i<=j){double x=t[i];t[i]=t[j];t[j]=x;i++;j--;}}if(kk<=j)hi=j;else if(kk>=i)lo=i;else break;}
    double th=t[kk];int n=0;for(int i=0;i<N;i++)n+=w->m[i]>th;int eq=250-n;double g=B/250;for(int i=0;i<N;i++){if(w->m[i]>th)w->m[i]+=g;else if(w->m[i]==th&&eq>0){w->m[i]+=g;eq--;}}return;}
  if(GOD==2){int n=0;uint32_t s=hsh(w->hist*2654435761u^(uint32_t)k*40503u);for(int i=0;i<N;i++)n+=(hsh(s^(uint32_t)i*2246822519u)&3)==0;
    double g=B/(n?n:1);for(int i=0;i<N;i++)if((hsh(s^(uint32_t)i*2246822519u)&3)==0)w->m[i]+=g;}}
static void gust(W*w,int k,int d){uint8_t g0[MAXB];memcpy(g0,w->gc,MAXB);w->hist=w->hist<<1|d;double c[MO],s[MO];for(int i=0;i<M;i++)wind(w->p[i],k,d,&c[i],&s[i]);
  int A=d?1:2,B=d?2:0;
  for(int u=0;u<SUB;u++)for(int i=0;i<M;i++){double*p=w->p[i],a=p[A]*c[i]-p[B]*s[i],b=p[A]*s[i]+p[B]*c[i];p[A]=a;p[B]=b;
    if(TD&&(u&3)==0){double r=sqrt(p[0]*p[0]+p[1]*p[1]+p[2]*p[2]);int ix=(int)((atan2(p[1],p[0])+M_PI)/(2*M_PI)*DW),iy=(int)((asin(p[2]/r)+M_PI/2)/M_PI*DH);if(ix>=DW)ix=DW-1;if(iy>=DH)iy=DH-1;if(ix<0)ix=0;if(iy<0)iy=0;TD[(i<GOLD?0:DW*DH)+iy*DW+ix]+=CW;}
    int cx=(int)((p[0]+1)*(C/2.)),cy=(int)((p[1]+1)*(C/2.)),cz=(int)((p[2]+1)*(C/2.));if(cx>C-1)cx=C-1;if(cy>C-1)cy=C-1;if(cz>C-1)cz=C-1;if(cx<0)cx=0;if(cy<0)cy=0;if(cz<0)cz=0;int q=(cx*C+cy)*C+cz;
    int g=i<GOLD,hit=-1;double bd=1;if(!NOCATCH)for(int n=0;n<CN[q];n++){int h=CL[q][n],pp=w->in[h];if(SOLO>=0&&h!=SOLO)continue;double x=p[0]-H[h][0],y=p[1]-H[h][1],z=p[2]-H[h][2],r=g?RE[pp]*GR[pp]:RB*SR[pp],e=(x*x+y*y+z*z)/(r*r);if(e<bd){bd=e;hit=h;}}
    if(hit>=0){int pp=w->in[hit];
      if(g){w->m[pp]*=GM[pp];if(bidx[pp]>=0&&w->gc[bidx[pp]]<255)w->gc[bidx[pp]]++;memcpy(p,SPN[w->ng++%SP],24);}
      else{if(w->m[pp]>MINM){w->m[pp]*=SM[pp];if(w->m[pp]<MINM){w->cost+=MINM-w->m[pp];w->m[pp]=MINM;}}if(bidx[pp]>=0&&w->sc[bidx[pp]]<255)w->sc[bidx[pp]]++;memcpy(p,SPN[SP+w->nc++%SP],24);}
      wind(p,k,d,&c[i],&s[i]);}}
  for(int i=0;i<N;i++){if(DR[i]!=1){w->m[i]*=DR[i];if(w->m[i]<MINM){w->cost+=MINM-w->m[i];w->m[i]=MINM;}}w->area[i]+=log2(w->m[i]/MINM);}
  for(int c2=0;c2<NB;c2++)if(MV[c2]&&k<GU-1&&w->gc[c2]==g0[c2]){int a=w->mh[c2];uint32_t x=(w->hist*2654435761u)^40503u^(k*97u)^((uint32_t)c2*2246822519u);x^=x>>15;x*=2246822519u;x^=x>>13;int b=NBR[a][x%6];
    int pb=w->in[b];int t=w->in[a];w->in[a]=pb;w->in[b]=t;w->mh[c2]=b;if(bidx[pb]>=0)w->mh[bidx[pb]]=a;}
  for(int c2=0;c2<NB;c2++)if(w->m[BP[c2]]>w->peak[c2])w->peak[c2]=w->m[BP[c2]];
  if(GOD&&k<GU-1&&(k+1)%GEVERY==0)god(w,k);}
static int better(const W*w,int a,int b){return w->m[a]>w->m[b]||(w->m[a]==w->m[b]&&w->area[a]>w->area[b]);}
// ---------- statistics
#define HB 400   // money histogram: log2(m/MINM) in 0.05 bins (0..20)
typedef struct{uint64_t n,anyb,allb;uint32_t win[N];uint64_t beat[MAXB],broke[MAXB],league[MAXB],richest[MAXB],hist[MAXB][HB];double mean[MAXB],gsum[MAXB],ssum[MAXB],best[MAXB];uint32_t bestId[MAXB];
  // god mode
  uint64_t topTal,ov100,wasted,richW,mayaTop10;double pie,med,mayaPlace,talTop10,cost,balls,caught,richMed,richHalf,poorMed,poorAhead,poorBroke,poorMean;uint64_t rk[N];}AG;
static float*REC;static uint16_t*BEAT;
static void leaf(const W*w,AG*a,uint32_t id){int b=0;for(int i=1;i<N;i++)if(better(w,i,b))b=i;a->win[b]++;a->n++;
  if(NB){int opp=BP[0];int lb=-1;
    for(int c=0;c<NB;c++){int p=BP[c];double m=w->m[p];int hb=(int)(log2(m/MINM)/0.05);if(hb<0)hb=0;if(hb>=HB)hb=HB-1;a->hist[c][hb]++;a->mean[c]+=m;a->broke[c]+=m<5000;
      if(c&&better(w,p,opp))a->beat[c]++;if(p==b)a->richest[c]++;if(lb<0||better(w,p,BP[lb]))lb=c;if(m>a->best[c]){a->best[c]=m;a->bestId[c]=id;}a->gsum[c]+=w->gc[c];a->ssum[c]+=w->sc[c];}
    a->league[lb]++;{int any=0,all=1;for(int c=1;c<NB;c++){if(ANYS&&!(ANYS>>c&1))continue;if(better(w,BP[c],opp))any=1;else all=0;}a->anyb+=any;a->allb+=all&&NB>1;}
    if(BEAT){uint16_t mk=0;for(int c=1;c<NB;c++)if(better(w,BP[c],opp))mk|=1u<<c;BEAT[id]=mk;}
    if(REC){float*r=REC+(size_t)id*NB*2;for(int c=0;c<NB;c++){r[2*c]=(float)w->m[BP[c]];r[2*c+1]=(float)w->peak[c];}}}
  if(GOD>=0&&!NB){ // talent at the top: rank everyone by money
    // partial selection of the 100 richest (simple: count how many are better, only for the top-100 talents + Maya, and the 100th richest threshold via quickselect)
    static __thread double t[N];double pie=0;for(int i=0;i<N;i++){t[i]=w->m[i];pie+=w->m[i];}a->pie+=pie;a->cost+=w->cost;a->balls+=w->balls;a->caught+=w->caught;
    int lo=0,hi=N-1,kk=N-100;while(lo<hi){double pv=t[(lo+hi)/2];int i=lo,j=hi;while(i<=j){while(t[i]<pv)i++;while(t[j]>pv)j--;if(i<=j){double x=t[i];t[i]=t[j];t[j]=x;i++;j--;}}if(kk<=j)hi=j;else if(kk>=i)lo=i;else break;}
    double th100=t[kk];
    lo=0;hi=N-1;kk=N/2;while(lo<hi){double pv=t[(lo+hi)/2];int i=lo,j=hi;while(i<=j){while(t[i]<pv)i++;while(t[j]>pv)j--;if(i<=j){double x=t[i];t[i]=t[j];t[j]=x;i++;j--;}}if(kk<=j)hi=j;else if(kk>=i)lo=i;else break;}
    double medv=t[kk];a->med+=medv;
    {double rr[N],pp[N];int nr=0,np=0;for(int i=0;i<N;i++){if(RICHP[i])rr[nr++]=w->m[i];else pp[np++]=w->m[i];}
     {int ah=0,br=0;double sm=0;for(int i=0;i<np;i++){ah+=pp[i]>10000.5;br+=pp[i]<5000;sm+=pp[i];}a->poorAhead+=(double)ah/np;a->poorBroke+=(double)br/np;a->poorMean+=sm/np;}
     if(nr){int h=0;for(int i=0;i<nr;i++)h+=rr[i]<50000;a->richHalf+=(double)h/nr;for(int i=1;i<nr;i++){double x=rr[i];int j=i-1;while(j>=0&&rr[j]>x){rr[j+1]=rr[j];j--;}rr[j+1]=x;}a->richMed+=rr[nr/2];}
     {int lo2=0,hi2=np-1,k2=np/2;while(lo2<hi2){double pv=pp[(lo2+hi2)/2];int i=lo2,j=hi2;while(i<=j){while(pp[i]<pv)i++;while(pp[j]>pv)j--;if(i<=j){double x=pp[i];pp[i]=pp[j];pp[j]=x;i++;j--;}}if(k2<=j)hi2=j;else if(k2>=i)lo2=i;else break;}a->poorMed+=pp[k2];}}
    int ov=0,was=0;for(int tp=0;tp<100;tp++){int p=PLACE[tp];if(w->m[p]>=th100)ov++;if(w->m[p]<medv)was++;}a->ov100+=ov;a->wasted+=was;
    a->topTal+=WHO[b]<100;a->richW+=RICHP[b];
    int maya=PLACE[0],r=1;for(int i=0;i<N;i++)if(better(w,i,maya))r++;a->mayaPlace+=r;a->mayaTop10+=r<=10;a->rk[r-1]++;
    // average talent place of the 10 richest
    double th10;{static __thread double u[N];for(int i=0;i<N;i++)u[i]=w->m[i];lo=0;hi=N-1;kk=N-10;while(lo<hi){double pv=u[(lo+hi)/2];int i=lo,j=hi;while(i<=j){while(u[i]<pv)i++;while(u[j]>pv)j--;if(i<=j){double x=u[i];u[i]=u[j];u[j]=x;i++;j--;}}if(kk<=j)hi=j;else if(kk>=i)lo=i;else break;}th10=u[kk];}
    double st=0;int cnt=0;for(int i=0;i<N;i++)if(w->m[i]>=th10){st+=WHO[i]+1;cnt++;}a->talTop10+=st/cnt;}}
static void dfs(const W*w,int k,uint32_t id,AG*a){if(k==GU){leaf(w,a,id);return;}for(int d=0;d<2;d++){W x=*w;CW=ldexp(1,GU-1-k);gust(&x,k,d);dfs(&x,k+1,id<<1|d,a);}}
static W W0;static int next_;static pthread_mutex_t mu=PTHREAD_MUTEX_INITIALIZER;static int PRE=8,SAMP=1;
static double*DBUF[9];static int DNEXT=0;
static void*job(void*v){AG*a=v;if(DENS){pthread_mutex_lock(&mu);TD=DBUF[DNEXT++];pthread_mutex_unlock(&mu);}for(;;){pthread_mutex_lock(&mu);int t=next_++;pthread_mutex_unlock(&mu);if(t>=1<<PRE)return 0;if(SAMP>1&&((t^(t>>4))&(SAMP-1)))continue;W w=W0;CW=ldexp(1,GU-PRE);for(int k=0;k<PRE;k++)gust(&w,k,t>>(PRE-1-k)&1);dfs(&w,PRE,t,a);}}
static void swapHouses(int a,int b){double r=RE[a];RE[a]=RE[b];RE[b]=r;int t=WHO[a];WHO[a]=WHO[b];WHO[b]=t;for(int i=0;i<N;i++)PLACE[WHO[i]]=i;}
int main(int c,char**v){
  if(c>1)GU=atoi(v[1]);if(getenv("SAMPLE"))SAMP=atoi(getenv("SAMPLE"));if(getenv("HG"))HG=atof(getenv("HG"));if(getenv("HR"))HR=atof(getenv("HR"));
  if(getenv("ANY")){char b2[128];strncpy(b2,getenv("ANY"),127);for(char*t=strtok(b2,",");t;t=strtok(0,","))ANYS|=1u<<atoi(t);}
  if(getenv("GOD"))GOD=atoi(getenv("GOD"));else GOD=0;if(getenv("FLOOR"))MINM=atof(getenv("FLOOR"));if(getenv("GEVERY"))GEVERY=atoi(getenv("GEVERY"));if(getenv("NRICH"))NRICH=atoi(getenv("NRICH"));
  const char*wf=getenv("WORLD")?getenv("WORLD"):"world19.bin";FILE*f=fopen(wf,"rb");fseek(f,0,SEEK_END);long n=ftell(f)/4;rewind(f);float*q=malloc(n*4);fread(q,4,n,f);fclose(f);
  SP=q[1];GOLD=q[2];CLOUD=q[3];RB=q[4];M=GOLD+CLOUD;float*p=q+5;for(int i=0;i<40;i++)PH[i]=*p++;for(int i=0;i<N;i++)for(int k=0;k<3;k++)H[i][k]=*p++;for(int i=0;i<N;i++)RE[i]=*p++;for(int i=0;i<N;i++){WHO[i]=*p++;PLACE[WHO[i]]=i;}
  SPN=malloc(sizeof(double[3])*SP*2);for(int i=0;i<SP*2;i++)for(int k=0;k<3;k++)SPN[i][k]=*p++;
  for(int i=0;i<N;i++){GM[i]=2;SM[i]=.5;GR[i]=1;SR[i]=1;DR[i]=1;M0[i]=10000;RICHP[i]=0;bidx[i]=-1;}
  double med=RE[PLACE[499]],gen=RE[PLACE[0]];for(int i=0;i<N;i++){double q=RE[i]/gen;PCATCH[i]=q*q;}
  // the average houses (ranks 471-530 by mean floors with everyone holding the same net), spread round the planet
  // 12 average houses (ranks 471-531 of 1,000 by mean floors with everyone holding the same net; percentiles 47-53), spread round
  // the planet (greedy farthest-first, away from the lucky houses 140 and 483). FIX 2026-12-10: the first list mixed house and
  // talent numbers (764, 328, 209 and 691 were not average houses).
  static const int HL[]={27,851,502,335,443,965,713,91,819,317,444,782};const int K=sizeof HL/sizeof*HL;int ROT=getenv("ROT")?atoi(getenv("ROT")):0;
  if(getenv("BUILDS")&&*getenv("BUILDS")){char buf[512];strncpy(buf,getenv("BUILDS"),511);
    for(char*tok=strtok(buf,",");tok;tok=strtok(0,",")){if(NB>=K){fprintf(stderr,"too many builds\n");return 1;}strncpy(BN[NB],tok,7);char*at=strchr(BN[NB],'@');if(at){BP[NB]=atoi(at+1);}else BP[NB]=HL[(NB+ROT)%K];NB++;}   // name@house pins a build to a house (no rotation)
    for(int c2=0;c2<NB;c2++){int pr=PLACE[494+c2];if(pr!=BP[c2])swapHouses(pr,BP[c2]);}   // the person with talent place 495+c2 moves into the build's house
    for(int c2=0;c2<NB;c2++){int pr=BP[c2];const char*tok=BN[c2];bidx[pr]=c2;
      RE[pr]=strchr(tok,'P')?(getenv("PNET")?med+atof(getenv("PNET"))*(gen-med):gen):med;
      if(strchr(tok,'G')){GM[pr]=3;SM[pr]=.25;}
      if(strchr(tok,'S')){GM[pr]=1.6;SM[pr]=.75;}
      if(strchr(tok,'H')){GR[pr]=HG;SR[pr]=HR;DR[pr]=HDRAG;}
      if(strchr(tok,'R'))M0[pr]=getenv("RICH")?atof(getenv("RICH")):100000;
      if(strchr(tok,'M'))MV[c2]=1;}}
  if(NRICH>0){for(int i=N/NRICH/2;i<N;i+=N/NRICH){if(i==PLACE[0]||i==PLACE[422])continue;M0[i]=100000;RICHP[i]=1;}}   // never Maya's house (260) or no. 423's (483)
  double mr=RB*HR;for(int i=0;i<N;i++){double r=RE[i]*GR[i];if(r>mr)mr=r;if(RB*SR[i]>mr)mr=RB*SR[i];}
  for(int x=0;x<C;x++)for(int y=0;y<C;y++)for(int z=0;z<C;z++){int id=(x*C+y)*C+z;uint16_t t[N];int k=0;for(int i=0;i<N;i++){double d=0;int u[3]={x,y,z};for(int a=0;a<3;a++){double lo=u[a]*2./C-1,hi=lo+2./C,e=H[i][a]<lo?lo-H[i][a]:H[i][a]>hi?H[i][a]-hi:0;d+=e*e;}if(d<=mr*mr)t[k++]=i;}CN[id]=k;CL[id]=malloc(2*k+2);memcpy(CL[id],t,2*k);}
  for(int i=0;i<N;i++)for(int j=0;j<6;j++){int b=-1;double bd=9;for(int o=0;o<N;o++){if(o==i)continue;int sk=0;for(int z=0;z<j;z++)sk|=NBR[i][z]==o;if(sk)continue;double x=H[i][0]-H[o][0],y=H[i][1]-H[o][1],zz=H[i][2]-H[o][2],e=x*x+y*y+zz*zz;if(e<bd){bd=e;b=o;}}NBR[i][j]=b;}
  for(int i=0;i<GOLD;i++)memcpy(W0.p[i],SPN[i],24);for(int i=0;i<CLOUD;i++)memcpy(W0.p[GOLD+i],SPN[SP+i],24);W0.ng=GOLD;W0.nc=CLOUD;W0.hist=1;
  for(int i=0;i<N;i++){W0.in[i]=i;W0.m[i]=M0[i];W0.area[i]=0;}for(int c2=0;c2<NB;c2++){W0.peak[c2]=M0[BP[c2]];W0.mh[c2]=BP[c2];}
  if(c>3){ // one future: ./duel 20 - <20 bits>  -> each build's money after every gust
    W w=W0;printf("year");for(int c2=0;c2<NB;c2++)printf(" | %10s",BN[c2]);printf(" | richest\n");
    for(int k=0;k<GU;k++){gust(&w,k,v[3][k]-'0');int b=0;for(int i=1;i<N;i++)if(better(&w,i,b))b=i;printf("%4d",2*(k+1));
      if(getenv("PREC")){for(int c2=0;c2<NB;c2++)printf(" | %.17g %d %d %d",w.m[BP[c2]],w.gc[c2],w.sc[c2],w.mh[c2]);printf(" | %d %.17g\n",b,w.m[b]);}
      else{for(int c2=0;c2<NB;c2++)printf(" | %10.0f",w.m[BP[c2]]);printf(" | no.%d $%.0f\n",WHO[b]+1,w.m[b]);}}
    return 0;}
  if(getenv("OUTF")&&NB)REC=calloc((size_t)(1u<<GU)*NB*2,4);if(getenv("BEATF")&&NB)BEAT=calloc((size_t)1u<<GU,2);
  if(getenv("NOCATCH"))NOCATCH=1;if(getenv("SOLO"))SOLO=atoi(getenv("SOLO"));
  if(getenv("DENS")){DENS=1;for(int i=0;i<9;i++)DBUF[i]=calloc(2*DW*DH,sizeof(double));}
  static AG a[9];pthread_t th[9];int NT=getenv("THREADS")?atoi(getenv("THREADS")):9;if(NT<1)NT=1;if(NT>9)NT=9;for(int i=0;i<NT;i++)pthread_create(&th[i],0,job,&a[i]);for(int i=0;i<NT;i++)pthread_join(th[i],0);
  AG*z=&a[0];for(int i=1;i<9;i++){AG*y=&a[i];z->n+=y->n;z->anyb+=y->anyb;z->allb+=y->allb;for(int k=0;k<N;k++){z->win[k]+=y->win[k];z->rk[k]+=y->rk[k];}
    for(int c2=0;c2<NB;c2++){z->beat[c2]+=y->beat[c2];z->broke[c2]+=y->broke[c2];z->league[c2]+=y->league[c2];z->richest[c2]+=y->richest[c2];z->mean[c2]+=y->mean[c2];z->gsum[c2]+=y->gsum[c2];z->ssum[c2]+=y->ssum[c2];
      for(int h=0;h<HB;h++)z->hist[c2][h]+=y->hist[c2][h];if(y->best[c2]>z->best[c2]){z->best[c2]=y->best[c2];z->bestId[c2]=y->bestId[c2];}}
    z->topTal+=y->topTal;z->ov100+=y->ov100;z->wasted+=y->wasted;z->richW+=y->richW;z->mayaTop10+=y->mayaTop10;z->pie+=y->pie;z->med+=y->med;z->mayaPlace+=y->mayaPlace;z->talTop10+=y->talTop10;z->cost+=y->cost;z->balls+=y->balls;z->caught+=y->caught;z->richMed+=y->richMed;z->richHalf+=y->richHalf;z->poorMed+=y->poorMed;z->poorAhead+=y->poorAhead;z->poorBroke+=y->poorBroke;z->poorMean+=y->poorMean;}
  if(DENS){for(int i=1;i<9;i++)for(int j=0;j<2*DW*DH;j++)DBUF[0][j]+=DBUF[i][j];FILE*o=fopen(getenv("DENS"),"wb");fwrite(DBUF[0],sizeof(double),2*DW*DH,o);fclose(o);}
  double T=z->n;
  if(NB){printf("DUEL %llu futures%s ROT %d | HG %.2f HR %.2f\n",(unsigned long long)z->n,SAMP>1?" (sample)":"",ROT,HG,HR);
    // machine-readable line per build: name beats broke league richest mean median best bestId golds storms (counts, not %)
    for(int c2=0;c2<NB;c2++){uint64_t cum=0;double md=0;for(int h=0;h<HB;h++){cum+=z->hist[c2][h];if(cum*2>=z->n){md=MINM*exp2((h+.5)*.05);break;}}
      printf("B %s %llu %llu %llu %llu %.6g %.6g %.6g %u %.4f %.4f %d\n",BN[c2],(unsigned long long)z->beat[c2],(unsigned long long)z->broke[c2],(unsigned long long)z->league[c2],(unsigned long long)z->richest[c2],z->mean[c2]/T,md,z->best[c2],z->bestId[c2],z->gsum[c2]/T,z->ssum[c2]/T,BP[c2]);}
    printf("T %llu\nANY %llu %llu\n",(unsigned long long)z->n,(unsigned long long)z->anyb,(unsigned long long)z->allb);
    for(int c2=0;c2<NB;c2++){printf("HIST %s",BN[c2]);for(int h=0;h<HB;h++)printf(" %llu",(unsigned long long)z->hist[c2][h]);puts("");}
    if(REC){FILE*o=fopen(getenv("OUTF"),"wb");fwrite(REC,4,(size_t)(1u<<GU)*NB*2,o);fclose(o);}
    if(BEAT){FILE*o=fopen(getenv("BEATF"),"wb");fwrite(BEAT,2,(size_t)1u<<GU,o);fclose(o);}}
  else{printf("GOD %d every %d gusts, %d rich | %llu futures%s\n",GOD,GEVERY,NRICH,(unsigned long long)z->n,SAMP>1?" (sample)":"");
    printf("richest person is a top-100 talent: %.2f%% | of the top-100 talents, in the 100 richest: %.2f | ...in the poorer half: %.2f\n",100*z->topTal/T,z->ov100/T,z->wasted/T);
    printf("richest person was born rich: %.2f%% | Maya (talent no.1) in the top ten: %.2f%%, average place %.1f | average talent place of the 10 richest: %.1f\n",100*z->richW/T,100*z->mayaTop10/T,z->mayaPlace/T,z->talTop10/T);
    printf("total money (pie): $%.0f | median person: $%.0f | floor cost: $%.0f (FLOOR $%.0f) | god balls %.0f, caught %.0f\n",z->pie/T,z->med/T,z->cost/T,MINM,z->balls/T,z->caught/T);
    printf("born rich: typical rich kid $%.0f, a rich kid ends below $50,000: %.2f%% | typical person born with $10,000: $%.0f\nborn with $10,000: ends ahead %.2f%%, ends below $5,000 %.2f%%, average $%.0f\n",z->richMed/T,100*z->richHalf/T,z->poorMed/T,100*z->poorAhead/T,100*z->poorBroke/T,z->poorMean/T);
    if(getenv("HOUSES")){FILE*o=fopen(getenv("HOUSES"),"w");for(int i=0;i<N;i++)fprintf(o,"%d %d %.4f\n",i,WHO[i]+1,(double)z->win[i]/T);fclose(o);}}
}
