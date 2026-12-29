// Washed flax quasi-static membrane. SI throughout, local x along the rail,
// local z toward the room. The prescribed heading is sampled from a pattern.
#include <algorithm>
#include <cmath>

namespace {
struct Vec {
    double x=0,y=0,z=0;
    Vec operator+(Vec b) const {return {x+b.x,y+b.y,z+b.z};}
    Vec operator-(Vec b) const {return {x-b.x,y-b.y,z-b.z};}
    Vec operator*(double b) const {return {x*b,y*b,z*b};}
    Vec& operator+=(Vec b) {return *this=*this+b;}
    Vec& operator-=(Vec b) {return *this=*this-b;}
    double dot(Vec b) const {return x*b.x+y*b.y+z*b.z;}
    double square() const {return dot(*this);}
};
double spring(Vec& g, Vec d, double length, double strength) {
    double s=std::sqrt(std::max(1.e-24,d.square()));
    double residual=s-length;
    double extra=(std::abs(residual)>.028*length)?
        residual-std::copysign(.028*length,residual):0.;
    g+=d*(strength*(residual+1.9*extra)/s);
    return .5*strength*(residual*residual+1.9*extra*extra);
}
}

extern "C" double membrane(
    int n, int m, double step, const double* v, const double* cut,
    const Vec* x, const Vec* target, const Vec* setting, Vec* g
) {
    double energy=0.;
    std::fill(g,g+n*m,Vec{});
    const double dx=step;
    // Density, gravity near the rim, axial and shear stiffness are estimates
    // for light washed drapery, not measured properties of a specific mill.
    constexpr double rho=.123, gravity=9.65, warp=750., weft=532., shear=28., bend=34.e-6;
    // Preserve orientation in a sheared plane through the cloth. This
    // permits the face-on silhouette of a fold to turn back on itself,
    // yet protects the separation of its neighbouring return. The tape
    // remains square to the track. Sample both slopes at each cell.
    auto turn=[](double s) {
        return .34*std::clamp((s-.143)/.851,0.,1.);
    };
    for(int row=0; row<n; ++row) {
        const double s=v[row];
        const double above=row>0?s-v[row-1]:0.;
        const double below=row+1<n?v[row+1]-s:0.;
        const double height=.5*(above+below);
        for(int col=0; col<m; ++col) {
            int i=row*m+col;
            bool seam=col<2||col>=m-2;
            // Four plies at the mitred corners oppose folding the edge
            // sharply back over itself while leaving the body supple.
            const double selvedge=std::max(0.,1.-.25*std::min(col,m-1-col));
            bool tape=s<.081||s>v[n-1]-.078;
            const double area=height*dx*(col==0||col==m-1?.5:1.);
            const double layers=1.+seam+tape*.86;
            const double stiffness=1.+seam*.35+tape*.39;
            // A cotton-covered weighting cord, 18 g per metre, bears on the
            // bottom turn and its two rows of stitching.
            const double ballast=(row==n-1?.012:row==n-2?.006:0.)*(col==0||col==m-1?.5:1.);
            const double weight=gravity*(rho*area*layers+ballast*dx);
            const Vec p=x[i];
            energy+=weight*p.y;
            g[i].y+=weight;
            // Material memory, gentle pressure and weighted heading.
            Vec d=p-target[i];
            Vec h{setting[i].x*d.x,setting[i].y*d.y,setting[i].z*d.z};
            energy+=.5*area*d.dot(h);
            g[i]+=h*area;
            // Rigid architectural clearances. A horizontal lower bound between
            // adjacent threads keeps the folded grid on the non-crossing branch.
            auto contact=[&energy](double gap,double& out,double slope=1.){
                if(gap>=0)return;
                double f=3950.*gap;
                out+=f*slope;
                energy+=.5*f*gap;
            };
            contact(p.y-.00146,g[i].y);
            contact(p.x+.004,g[i].x);
            contact(.120+p.z,g[i].z);
            contact((s<.205?.101:.208)-p.z,g[i].z,-1.);
            if(col+1<m) {
                Vec q=x[i+1]-p, force;
                energy+=spring(force,q,dx,weft*height/dx*stiffness);
                const double k=turn(s),d=q.x+k*q.z-.00078;
                if(d<0.){
                    energy+=.5*3950.*d*d;force.x+=3950.*d;force.z+=3950.*d*k;
                }
                g[i+1]+=force;
                g[i]-=force;
            }
            if(row+1<n) {
                Vec force;
                energy+=spring(force,x[i+m]-p,below*cut[col],warp*dx/below*(s<.156?2.13:1.)*stiffness);
                const double drop=s>2.88?.083:s>2.755?.135:.43;
                contact(p.y-x[i+m].y-below*std::max(drop,.36*selvedge),force.y,-1.);
                g[i+m]+=force;
                g[i]-=force;
            }
            if(col+1<m&&row+1<n) {
                // The two triangles must remain orientation-preserving in
                // the track plane. The area guard complements the edge guards
                // at a tight pinch or when the weighted hem touches down.
                auto check=[&](int a,int b,int c) {
                    Vec u=x[b]-x[a],v=x[c]-x[a];
                    double det=(u.y*v.x-u.x*v.y)/(dx*below);
                    // The cell-average shear term below is blind to equal and
                    // opposite shear on either side of an emerging crease.
                    // Bound the yarn angle of each triangle independently.
                    double product=u.dot(v),uu=u.square(),vv=v.square();
                    if(product*product>.145*.145*uu*vv){
                        double inv=1./std::sqrt(std::max(1.e-24,uu*vv));
                        double angle=product*inv;
                        double delta=angle-std::copysign(.145,angle);
                        double force=355.*dx*below*delta;
                        Vec gu=(v*inv-u*(angle/uu))*force;
                        Vec gv=(u*inv-v*(angle/vv))*force;
                        energy+=.5*force*delta;
                        g[b]+=gu;g[c]+=gv;g[a]-=gu+gv;
                    }
                    double slope=u.y*v.z-u.z*v.y;
                    double k=turn(s+(slope<0?below+.041:-.041));
                    det+=k*slope/(dx*below);
                    if(det>=.044)return;
                    double f=3900.*(det-.044);
                    energy+=.5*f*(det-.044)*dx*below;
                    Vec gu=Vec{-v.y,v.x+k*v.z,-k*v.y}*f,gv=Vec{u.y,-u.x-k*u.z,k*u.y}*f;
                    g[b]+=gu;g[c]+=gv;g[a]-=gu+gv;
                };
                check(i,i+1,i+m);
                check(i+m+1,i+m,i+1);
                Vec du=(x[i+1]+x[i+m+1]-p-x[i+m])*.5;
                Vec dv=(x[i+m]+x[i+m+1]-p-x[i+1])*.5;
                double dot=du.dot(dv), k=shear/(dx*below)*stiffness*(s>2.72?1.87:1.);
                energy+=.5*k*dot*dot;
                Vec ga=dv*(k*.5*dot),gb=du*(k*.5*dot);
                g[i]-=ga+gb;
                g[i+1]+=ga-gb;
                g[i+m]+=gb-ga;
                g[i+m+1]+=ga+gb;
            }
            auto bendCost=[&](int off,double a,double b,double span,double stiffness) {
                Vec curvature=(x[i+off]-p)*(1./b)-(p-x[i-off])*(1./a);
                Vec force=curvature*(bend*stiffness*2.*span/(a+b));
                energy+=.5*curvature.dot(force);
                Vec left=force*(1./a),right=force*(1./b);
                g[i-off]+=left;
                g[i+off]+=right;
                g[i]-=left+right;
            };
            if(col>0&&col+1<m)bendCost(1,dx,dx,height,layers*(s>2.918?2.3:1.));
            if(row>0&&row+1<n)bendCost(m,above,below,dx,layers*((s>2.862&&s<2.920?.67:1.)+selvedge*(s>2.65?5.:1.3)));
        }
    }
    return energy;
}
