// Offline mass-lumped knit panels. XPBD extension, bias shear and curvature.
// Pairs retain their pre-step side. Refit contacts after every 3.6 ms of cloth time.
#include <algorithm>
#include <vector>
#include <cmath>
#include <cstdio>
#include <cstdlib>
using namespace std;
struct V {
 double x,y,z;
 V operator+(V a)const{return{x+a.x,y+a.y,z+a.z};}
 V operator-(V a)const{return{x-a.x,y-a.y,z-a.z};}
 V operator*(double s)const{return{x*s,y*s,z*s};}
 V operator/(double s)const{return *this*(1/s);}
 double dot(V a)const{return x*a.x+y*a.y+z*a.z;}
 double sq()const{return dot(*this);}
 double len()const{return sqrt(sq());}
 V maxv(V a)const{return{max(x,a.x),max(y,a.y),max(z,a.z)};}
 V minv(V a)const{return{min(x,a.x),min(y,a.y),min(z,a.z)};}
};
struct Tri {
 V a,b,c;
 V nearest(V p)const{
  const V u=b-a,v=c-a;
  const double d1=u.dot(p-a),d2=v.dot(p-a);
  if(d1<=0&&d2<=0)return a;
  const double d3=u.dot(p-b),d4=v.dot(p-b);
  if(d3>=0&&d4<=d3)return b;
  const double t=d1*d4-d3*d2;
  if(t<=0&&d1>=0&&d3<=0)return a+u*(d1/(d1-d3));
  const double d5=u.dot(p-c),d6=v.dot(p-c);
  if(d6>=0&&d5<=d6)return c;
  const double s=d5*d2-d1*d6;
  if(s<=0&&d2>=0&&d6<=0)return a+v*(d2/(d2-d6));
  const double q=d3*d6-d5*d4;
  if(q<=0&&d4>=d3&&d5>=d6)return b+(c-b)*((d4-d3)/(d4-d3+d5-d6));
  return a+(u*s+v*t)/(q+s+t);
 }
 V mid()const{return (a+b+c)/3;}
};
struct Node{
 V lo,hi;
 int l=-1,r=-1,start,end;
 double dist(V p)const{return (lo.maxv(p).minv(hi)-p).sq();}
};
struct Chair{
 vector<Node> tree;
 vector<int> order;
 const Tri* mesh;
 int build(int start,int end){
  Node node;node.start=start;node.end=end;
  node.lo=V{1e4,1e4,1e4};node.hi=node.lo*(-1);
  for(int i=start;i<end;i++){
   const Tri& f=mesh[order[i]];
   node.lo=node.lo.minv(f.a).minv(f.b).minv(f.c);
   node.hi=node.hi.maxv(f.a).maxv(f.b).maxv(f.c);
  }
  if(end-start>5){
   V len=node.hi-node.lo;
   int a=len.x>len.y?(len.x>len.z?0:2):(len.y>len.z?1:2);
   int mid=(start+end)/2;
   nth_element(order.begin()+start,order.begin()+mid,order.begin()+end,[&](int i,int j){
    V diff=mesh[i].mid()-mesh[j].mid();return (a==0?diff.x:a==1?diff.y:diff.z)<0;
   });
   node.l=build(start,mid);node.r=build(mid,end);
  }
  tree.push_back(node);return int(tree.size())-1;
 }
 Chair(int n,const Tri* tris):mesh(tris){for(int i=0;i<n;i++)order.push_back(i);build(0,n);}
 void query(V p,double &distance,int& id,V& closest,int i=-1)const{
  const Node& node=tree[i<0?tree.size()-1:i];
  if(node.l<0){
   for(int j=node.start;j<node.end;j++){
    int f=order[j];V q=mesh[f].nearest(p);double d=(p-q).sq();
    if(d<distance){id=f;distance=d;closest=q;}
   }
  }else{
   double L=tree[node.l].dist(p),R=tree[node.r].dist(p);
   if(L<R){
    if(L<distance)query(p,distance,id,closest,node.l);
    if(R<distance)query(p,distance,id,closest,node.r);
   }else{
    if(R<distance)query(p,distance,id,closest,node.r);
    if(L<distance)query(p,distance,id,closest,node.l);
   }
  }
 }
};
extern "C" void closest(int n,const V* points,int ntri,const Tri* triangles,double* distance,int* ids,V* normals){
 Chair chair(ntri,triangles);
 for(int i=0;i<n;i++){
  double dsq=9e9;int id=-1;V hit;
  chair.query(points[i],dsq,id,hit);
  distance[i]=sqrt(dsq);ids[i]=id;normals[i]=(points[i]-hit)/(distance[i]+1e-15);
 }
}
struct Link {
 int a,b;
 double length,alpha,lambda;
 void solve(V* p){
  V d=p[b]-p[a];double l=d.len();
  double shift=(l-length-alpha*lambda)/(2+alpha);
  lambda+=shift;
  d=d*(shift/(l+1e-16)); p[a]=p[a]+d;p[b]=p[b]-d;
 }
};
struct Contact{
 int a,b;
 V normal;
 double depth,slip;
 V target;
 void solve(V* p,const V* start)const{
  const V gap=p[a]-(b<0?target:p[b]);
  const double diff=depth-gap.dot(normal);
  if(diff<=0)return;
  const V move=gap-(start[a]-(b<0?target:start[b]));
  const V lateral=move-normal*move.dot(normal);
  const V push=(normal*diff-lateral*min(1.,slip*diff/(lateral.len()+1e-16)))*(b<0?1:.5);
  p[a]=p[a]+push;if(b>=0)p[b]=p[b]-push;
 }
};
static unsigned int box(int x,int y,int z){return (unsigned(x)*41507591u ^ unsigned(y)*83492791u ^ unsigned(z)*1325777u)&65535u;}
extern "C" void gravity(int n,V* p,int ntri,const Tri* triangles,int m,const V* pairs,const double* spring,
 const int* avoidOffsets,const int* avoid,int steps,int passes,double dt,double mass,double thickness,double standoff,
 double dry,double mu,double air,int report,V* sample,double fade){
 const Chair chair(ntri,triangles);
 vector<Link> springs;
 for(int j=0;j<m;j++)springs.push_back({int(pairs[j].x),int(pairs[j].y),pairs[j].z,mass/(dt*dt*spring[j]),0});
 vector<Contact> cons;vector<V> start(n),v(n);
 vector<int> first(65536),next(n);
 const double search=thickness+.006,treeSearch=max(standoff+.011,.017);
 const double size=search;
 int samples=0;
 for(int step=0;step<steps;step++){
  cons.clear(); fill(first.begin(),first.end(),-1);
  for(int i=0;i<n;i++){
   V pos=start[i]=p[i];
   int x=int(floor(pos.x/size)),y=int(floor(pos.y/size)),z=int(floor(pos.z/size));
   for(int a=x-1;a<=x+1;a++)for(int b=y-1;b<=y+1;b++)for(int c=z-1;c<=z+1;c++){
    for(int j=first[box(a,b,c)];j>=0;j=next[j]){
     V d=pos-start[j];double dsq=d.sq();
     if(dsq>search*search)continue;
     bool adjacent=false;
     for(int k=avoidOffsets[i];k<avoidOffsets[i+1];k++)adjacent|=j==avoid[k];
     if(adjacent)continue;
     cons.push_back({i,j,d/(sqrt(dsq)+1e-16),thickness,mu,{}});
    }
   }
   next[i]=first[box(x,y,z)];first[box(x,y,z)]=i;
  }
  const int internal=cons.size();
  for(int i=0;i<n;i++){
   double d2=treeSearch*treeSearch;V hit;int id=-1;
   chair.query(start[i],d2,id,hit);
   if(id>=0)cons.push_back({i,-1,(start[i]-hit)/(sqrt(d2)+1e-16),standoff,dry,hit});
   if(start[i].y<treeSearch)cons.push_back({i,-1,{0,1,0},standoff,dry,{}});
   double damping=air+v[i].len()*1.45+fade*max(0.0,1.-(steps-step)*6./steps);
   v[i].y-=9.807*dt;
   v[i]=v[i]/(1+dt*damping);
   if(v[i].len()*dt>.0049)v[i]=v[i]*(.0049/(v[i].len()*dt));
   p[i]=p[i]+v[i]*dt;
  }
  for(auto& l:springs)l.lambda=0;
  for(int it=0;it<passes;it++){
   if((it+step)%2)for(auto& l:springs)l.solve(p);
   else for(auto i=springs.rbegin();i!=springs.rend();i++)i->solve(p);
   for(const auto& c:cons)c.solve(p,start.data());
  }
  double v2=0;
  for(int i=0;i<n;i++){v[i]=(p[i]-start[i])/dt;v2+=v[i].sq();}
  if(report>0&&(step+1)%report==0){
   fprintf(stderr,"s %.3f | v.rms %.4f m/s | self %d | chair %d\n",dt*(step+1),sqrt(v2/n),internal,int(cons.size())-internal);
   for(int i=0;i<n;i++)sample[samples*n+i]=p[i];
   samples++;
  }
 }
}
