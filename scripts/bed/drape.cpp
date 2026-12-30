// The World Above • fitted drape solver. Metres, Y up.
// Relaxation runs in rim-normalized time tau=sqrt(gLocal/gRim)*t.
// A local gravity step gLocal*dt^2 equals gRim*dtau^2. This is a
// static settling problem. No transient trajectory is played back.
// Project material stretch/shear, bend and contact constraints separately.
// Signed distances describe static millwork. The bedclothes are mobile grids
// with finite collision radii. Finished layers become supports for the next.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <vector>

namespace {
using std::min;
using std::max;
using std::vector;
struct V {
    double x=0,y=0,z=0;
    V operator+(V a)const{return {x+a.x,y+a.y,z+a.z};}
    V operator-(V a)const{return {x-a.x,y-a.y,z-a.z};}
    V operator*(double k) const{return {k*x,k*y,k*z};}
    V operator/(double k) const{return *this*(1/k);}
    V& operator+=(V a){return *this=*this+a;}
    V& operator-=(V a){return *this=*this-a;}
    double dot(V a)const{return x*a.x+y*a.y+z*a.z;}
    double len2()const{return dot(*this);}
    V cross(V a)const{return {y*a.z-z*a.y,z*a.x-x*a.z,x*a.y-y*a.x};}
};
struct Stretch {double a,b,len,k;};
struct Bend {double a,b,c,k;};
struct Ball {V p; double r;};
struct Candidate {int a,b; double h;};
struct Box {V center,half;double radius;};
struct Tri {int32_t a,b,c;};
struct Anchor {double i; V p; double k,firststep,laststep;};

// Signed distance and normal of a rounded rectangular prism. Retain exact
// planar faces so stacked sheets rest flat in the limit of small bend radius.
inline void collide(V &p,V prev,double radius,const Box &box,double mu){
    V offset=p-box.center;
    double s=radius+box.radius;
    V d={std::abs(offset.x)-box.half.x+box.radius,
         std::abs(offset.y)-box.half.y+box.radius,
         std::abs(offset.z)-box.half.z+box.radius};
    if(d.x>=s||d.y>=s||d.z>=s) return;
    V n={max(d.x,0.),max(d.y,0.),max(d.z,0.)};
    double l=n.len2();
    if(l>=s*s)return;
    if(l<=1.e-24){
        double deepest=max(d.x,max(d.y,d.z));
        n=d.x==deepest ? V{1,0,0} : d.y==deepest ? V{0,1,0} : V{0,0,1};
        l=deepest;
    }else{
        l=std::sqrt(l); n=n/l;
    }
    n={std::copysign(n.x,offset.x),std::copysign(n.y,offset.y),std::copysign(n.z,offset.z)};
    V drift=p-prev;
    V shear=drift-n*drift.dot(n);
    p+=n*(s-l)-shear*min(.95,mu*(s-l)/std::sqrt(shear.len2()+1.e-20));
}

struct Grid {
    // Hash cells only inside this set's working volume.
    int width,height,depth;
    double h;
    vector<int> start,next;
    Grid(double spacing,int count):h(spacing){
        width=depth=int(std::ceil(4/h))+4; height=int(std::ceil(2.8/h))+4;
        start.resize(width*height*depth,-1); next.resize(count);
    }
    int cell(V p) const{
        int x=std::clamp(int((p.x+2)/h)+2,1,width-2);
        int y=std::clamp(int((p.y+1)/h)+2,1,height-2);
        int z=std::clamp(int((p.z+2)/h)+2,1,depth-2);
        return x+width*(y+height*z);
    }
    void add(int index,V p){
        int i=cell(p);
        next[index]=start[i];
        start[i]=index;
    }
};

void pressure(V* x,int np,const Tri* tri,int nt,vector<V>& grad,double target,double k) {
    std::fill(grad.begin(),grad.end(),V{});
    double vol=0;
    for(int i=0;i<nt;i++){
        auto [a,b,c]=tri[i];
        auto cross=(x[b]-x[a]).cross(x[c]-x[a]);
        vol+=cross.dot(x[a]);
        grad[a]+=cross; grad[b]+=cross; grad[c]+=cross;
    }
    double g2=1e-15;
    for(auto v:grad)g2+=v.len2();
    double f=std::clamp(k*(6*target-vol)/g2,-5.,5.);
    for(int i=0;i<np;i++)x[i]+=grad[i]*f;
}

} // namespace

extern "C" void drape(V* x,int np,const V* uv,const double* radii,
                      const Stretch* spring,int ns,const Bend* beam,int nb,
                      const Ball* support,int nc,const Box* boxes,int nbox,
                      const Tri* tri,int nt,const Anchor* pin,int nanchor,
                      double fill,double fillk,double maxVel,double damping,
                      double fric,double self,double dt,double grow,int steps,int iterations){
    vector<V> prev(x,x+np),grad(np);
    double maxR=*std::max_element(radii,radii+np);
    double supportR=0;
    for(int j=0;j<nc;j++)supportR=max(supportR,support[j].r);
    double pad=.0035;
    Grid g(max(.021,maxR+max(maxR,supportR)+pad),np+nc);
    vector<Candidate> pairs;
    vector<int> backup;
    for(int j=0;j<nc;j++)g.add(j+np,support[j].p);
    backup=g.start;
    double growth=1;
    auto stretch=[&](int i){
        auto s=spring[i];
        V& a=x[int(s.a)];V& b=x[int(s.b)];
        V d=a-b;double l=d.len2();
        if(l<1.e-15)return;
        V corr=d*(s.k*.5*((s.len*growth)/std::sqrt(l)-1.));
        a+=corr;b-=corr;
    };

    for(int frame=0;frame<steps;frame++){
        double t=std::clamp((frame-20.)/78.,0.,1.);
        growth=1-grow*(1-t*t*(3-2*t));
        for(int i=0;i<np;i++){
            V vel=(x[i]-prev[i])*damping+V{0,-9.80665*dt*dt,0};
            double maxd=maxVel*dt;
            if(vel.len2()>maxd*maxd)vel=vel*(maxd/std::sqrt(vel.len2()));
            prev[i]=x[i]; x[i]+=vel;
        }
        // A material point ignores its immediate neighbours on the uncut
        // shell. The two faces of closed cushions have separate UV depths.
        g.start=backup;
        pairs.clear();
        for(int i=0;i<np;i++){
            int base=g.cell(x[i]);
            for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int q=-1;q<=1;q++){
                int here=base+q+g.width*(y+g.height*z);
                for(int j=g.start[here];j>=0;j=g.next[j]){
                    V d=x[i]-(j<np ? x[j] : support[j-np].p);
                    double h=radii[i]+(j<np ? radii[j] : support[j-np].r);
                    if(d.len2()>(h+pad)*(h+pad))continue;
                    if(j<np && (self<=0 || (uv[i]-uv[j]).len2()<=self*self*h*h))continue;
                    pairs.push_back({i,j,h});
                }
            }
            if(self>0)g.add(i,x[i]);
        }

        for(int pass=0;pass<iterations;pass++){
            if(fill>0)pressure(x,np,tri,nt,grad,fill,fillk);
            for(int i=0;i<nb;i++){
                auto b=beam[i];
                V &u=x[int(b.a)], &v=x[int(b.b)], &w=x[int(b.c)];
                V c=(u+w-v*2)*(b.k/6.);
                u-=c;w-=c;v+=c*2;
            }
            if((frame+pass)&1)for(int i=0;i<ns;i++)stretch(i);
            else for(int i=ns;i--;)stretch(i);

            for(int i=0;i<nanchor;i++){
                auto a=pin[i];
                if(frame<a.firststep||frame>a.laststep)continue;
                x[int(a.i)]+=(a.p-x[int(a.i)])*a.k;
            }
            for(auto pair:pairs){
                auto [i,j,h]=pair;
                V d=x[i]-(j<np ? x[j] : support[j-np].p);
                double l2=d.len2();
                if(l2>=h*h||l2<1e-18)continue;
                double l=std::sqrt(l2);
                V n=d/l;
                V drift=x[i]-prev[i];
                if(j<np)drift-=x[j]-prev[j];
                V shear=drift-n*drift.dot(n);
                double k=min(.85,fric*(h-l)/std::sqrt(shear.len2()+1e-20));
                V corr=(n*(h-l)-shear*k)*(j<np ? .37:.83);
                x[i]+=corr;
                if(j<np)x[j]-=corr;
            }
            for(int i=0;i<np;i++)for(int j=0;j<nbox;j++)
                collide(x[i],prev[i],radii[i],boxes[j],fric);
        }
    }
}

// Once the thickened duvet has been sewn, the throw and the loose ends
// can settle against the actual triangles. A sphere grid like the coarse
// solver's would leave noticeable gaps between threads and their support.
namespace {
struct Face {
    V a,b,c,n;
    V midpoint()const{return (a+b+c)/3.;}
    static V edge(V p,V a,V b){
        V d=b-a;
        return a+d*std::clamp((p-a).dot(d)/d.len2(),0.,1.);
    }
    V closest(V p)const{
        if((b-a).cross(p-a).dot(n)>=0 && (c-b).cross(p-b).dot(n)>=0 && (a-c).cross(p-c).dot(n)>=0)
            return p-n*(p-a).dot(n);
        V q=edge(p,a,b),r=edge(p,b,c),s=edge(p,c,a);
        if((p-r).len2()<(p-q).len2())q=r;
        return (p-s).len2()<(p-q).len2()?s:q;
    }
};
struct Node {
    V lo={1e10,1e10,1e10},hi={-1e10,-1e10,-1e10};
    int first=0,last=0,left=-1,right=-1;
    void include(V p){
        lo={min(lo.x,p.x),min(lo.y,p.y),min(lo.z,p.z)};
        hi={max(hi.x,p.x),max(hi.y,p.y),max(hi.z,p.z)};
    }
    double gap2(V p)const{
        V d=lo-p,e=p-hi;
        return V{max(0.,max(d.x,e.x)),max(0.,max(d.y,e.y)),max(0.,max(d.z,e.z))}.len2();
    }
};
struct Hit {
    double best=1.e18;
    V delta,n;
};
struct Support {
    vector<Face> faces;
    vector<Node> tree;
    int branch(int first,int last){
        Node node;
        node.first=first;node.last=last;
        for(int j=first;j<last;j++){
            const auto &f=faces[j];
            node.include(f.a);node.include(f.b);node.include(f.c);
        }
        if(last-first>8){
            V d=node.hi-node.lo;
            auto measure=[d](V p){
                return d.x>=max(d.y,d.z)?p.x:d.y>=d.z?p.y:p.z;
            };
            int middle=(first+last)/2;
            std::nth_element(faces.begin()+first,faces.begin()+middle,faces.begin()+last,
                [measure](const Face& a,const Face& b){
                    return measure(a.midpoint())<measure(b.midpoint());
                });
            node.left=branch(first,middle);
            node.right=branch(middle,last);
        }
        tree.push_back(node);
        return int(tree.size())-1;
    }
    void search(int id,V p,Hit& h)const{
        const auto& node=tree[id];
        if(node.left<0){
            for(int i=node.first;i<node.last;i++){
                const Face& f=faces[i];
                V q=f.closest(p),d=p-q;
                double dist=d.len2();
                if(dist>h.best+1e-18)continue;
                // At a shared edge or corner any one arbitrarily chosen
                // incident face can give the wrong side. Accumulate the
                // incident normals, weighted by angle at shared vertices.
                V n=f.n;
                for(V a:{f.a,f.b,f.c}){
                    if((q-a).len2()>1e-22)continue;
                    V u=a-f.a,v=a-f.b,w=a-f.c;
                    if(u.len2()<1e-22)u=w;
                    else if(v.len2()<1e-22)v=w;
                    n=n*std::atan2(std::sqrt(u.cross(v).len2()),u.dot(v));
                    break;
                }
                if(dist<h.best-1e-18)h={dist,d,n};
                else h.n+=n;
            }
            return;
        }
        int left=node.left,right=node.right;
        double a=tree[left].gap2(p),b=tree[right].gap2(p);
        if(a>b){std::swap(left,right);std::swap(a,b);}
        if(a<h.best+1e-18)search(left,p,h);
        if(b<h.best+1e-18)search(right,p,h);
    }
};
}

extern "C" Support* surface_tree(const V* x,const Tri* tri,int nt){
    auto* m=new Support();
    m->faces.reserve(nt);
    for(int i=0;i<nt;i++){
        auto [a,b,c]=tri[i];
        V n=(x[b]-x[a]).cross(x[c]-x[a]);
        m->faces.push_back({x[a],x[b],x[c],n/std::sqrt(n.len2())});
    }
    m->branch(0,nt);
    return m;
}
extern "C" void nearest_surface(const Support* m,const V* p,int count,double* gap,V* outward){
    for(int i=0;i<count;i++){
        Hit h;
        m->search(int(m->tree.size())-1,p[i],h);
        gap[i]=std::copysign(std::sqrt(h.best),h.delta.dot(h.n));
        outward[i]=h.best>1.e-24?h.delta/gap[i]:h.n/max(std::sqrt(h.n.len2()),1.e-18);
    }
}
extern "C" void release_surface(Support* m){delete m;}
