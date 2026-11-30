using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Text;
using System.Runtime.InteropServices;

public static class NikahArtwork {
    const int W=720, H=1280, S=2;
    static double Limit(double x) { return Math.Min(1,Math.Max(0,x)); }
    static double Ease(double a,double b,double x) { double t=Limit((x-a)/(b-a));return t*t*(3-2*t); }
    static double Mix(double a,double b,double v) { return a+(b-a)*v; }
    static Bitmap Scale(Image source,int w,int h) {
        Bitmap b=new Bitmap(w,h,PixelFormat.Format24bppRgb);
        using (Graphics g=Graphics.FromImage(b))
        using (ImageAttributes wrap=new ImageAttributes()) {
            g.Clear(Color.White);
            g.InterpolationMode=InterpolationMode.HighQualityBicubic;
            g.PixelOffsetMode=PixelOffsetMode.HighQuality;
            wrap.SetWrapMode(WrapMode.TileFlipXY);
            g.DrawImage(source,new Rectangle(0,0,w,h),0,0,source.Width,source.Height,GraphicsUnit.Pixel,wrap);
        }
        return b;
    }
    class Plane {
        public byte[] data; public int w,h,stride;
        public Plane(Bitmap b) {
            w=b.Width;h=b.Height;
            BitmapData region=b.LockBits(new Rectangle(0,0,w,h),ImageLockMode.ReadOnly,PixelFormat.Format24bppRgb);
            stride=region.Stride;data=new byte[stride*h];Marshal.Copy(region.Scan0,data,0,data.Length);b.UnlockBits(region);
        }
    }
    static void Words(Graphics g,string phrase,string fontfile,float size,float inkCenter) {
        using(PrivateFontCollection priv=new PrivateFontCollection())
        using(GraphicsPath outline=new GraphicsPath())
        using(StringFormat fmt=(StringFormat)StringFormat.GenericTypographic.Clone())
        using(SolidBrush green=new SolidBrush(Color.FromArgb(34,85,63))) {
            priv.AddFontFile(fontfile);
            using(FontFamily family=priv.Families[0]) {
                FontStyle style=fontfile.Contains("Italic")?FontStyle.Italic:FontStyle.Regular;
                if(!family.IsStyleAvailable(style))style=FontStyle.Regular;
                outline.AddString(phrase,family,(int)style,size*S,new PointF(0,0),fmt);
                RectangleF r=outline.GetBounds();
                using(Matrix move=new Matrix()) {
                    move.Translate((W*S-r.Width)/2-r.X,inkCenter*S-r.Height/2-r.Y);
                    outline.Transform(move);
                }
                g.FillPath(green,outline);
            }
        }
    }
    public static void Render(string ground,string wash,string top,string bottom,string output) {
      using(Image bgFile=Image.FromFile(ground)) using(Image washFile=Image.FromFile(wash))
      using(Image topFile=Image.FromFile(top)) using(Image bottomFile=Image.FromFile(bottom)) {
        int topW=674*S, botW=574*S;
        int topH=(int)Math.Round((double)topW*topFile.Height/topFile.Width);
        int botH=(int)Math.Round((double)botW*bottomFile.Height/bottomFile.Width);
        using(Bitmap bg=Scale(bgFile,W*S,H*S)) using(Bitmap mist=Scale(washFile,W*S,H*S))
        using(Bitmap picA=Scale(topFile,topW,topH)) using(Bitmap picB=Scale(bottomFile,botW,botH))
        using(Bitmap canvas=new Bitmap(W*S,H*S,PixelFormat.Format24bppRgb)) {
          Plane paper=new Plane(bg), veil=new Plane(mist), a=new Plane(picA), b=new Plane(picB);
          var box=new Rectangle(0,0,W*S,H*S);
          BitmapData map=canvas.LockBits(box,ImageLockMode.WriteOnly,PixelFormat.Format24bppRgb);
          byte[] result=new byte[map.Stride*map.Height];
          int bottomY=H*S-botH;
          for(int j=0;j<H*S;j++) {
            double y=(j+.5)/S;
            bool upper=(j<bottomY);Plane p=upper?a:b;
            int py=upper?j:j-bottomY;
            if(py<0)py=0;if(py>=p.h)py=p.h-1;
            for(int i=0;i<W*S;i++) {
              double x=(i+.5)/S;
              double nx=(x-360)/360;
              int baseIdx=j*paper.stride+i*3, washIdx=j*veil.stride+i*3;
              double grain=(255-(.23*veil.data[washIdx]+.60*veil.data[washIdx+1]+.17*veil.data[washIdx+2]))/32;
              double waviness=7*Math.Sin(x*.017+y*.006)+3*Math.Sin(x*.044+y*.014)+2*(grain-.40);
              int px=i-(W*S-p.w)/2;
              double fromEdge=Math.Min(px+0.5,p.w-px-0.5)/S;
              // Fold only the quiet peripheral pixels into the watercolor.
              if(px<0)px=Math.Min(-px-1,p.w-1);
              if(px>=p.w)px=Math.Max(0,2*p.w-1-px);
              px=Math.Max(3*S,Math.Min(p.w-1-3*S,px));
              int idx=py*p.stride+px*3;
              double sides=Ease(-23,43,fromEdge+waviness);
              double vertical;
              if(upper) {
                double drift=16*nx+17*nx*nx+waviness;
                vertical=1-Ease(409,592,y+drift);
              } else {
                double shoulder=87*nx*nx+waviness;
                vertical=Ease(bottomY/(double)S+1,bottomY/(double)S+102,y-shoulder);
              }
              double opacity=sides*vertical;
              double white=.58*Math.Exp(-Math.Pow((y-594)/115,2))*(1-.45*nx*nx);
              int off=j*map.Stride+i*3;
              for(int c=0;c<3;c++) {
                double tint=Mix(paper.data[baseIdx+c],veil.data[washIdx+c],.29);
                tint=Mix(tint,255,white);
                result[off+c]=(byte)Math.Round(Mix(tint,p.data[idx+c],opacity));
              }
            }
          }
          Marshal.Copy(result,0,map.Scan0,result.Length);canvas.UnlockBits(map);
          using(Graphics g=Graphics.FromImage(canvas)) {
            g.SmoothingMode=SmoothingMode.AntiAlias;g.PixelOffsetMode=PixelOffsetMode.HighQuality;
            string fontDir=Environment.GetFolderPath(Environment.SpecialFolder.Fonts);
            Words(g,"Nikah was Solemnized",System.IO.Path.Combine(fontDir,"CormorantGaramond-SemiBold.ttf"),54,548);
            Words(g,"on Dasth Mubarak of",System.IO.Path.Combine(fontDir,"CormorantGaramond-MediumItalic.ttf"),38,595);
            Words(g,"Aqa Maula (T.U.S.)",System.IO.Path.Combine(fontDir,"CormorantGaramond-SemiBold.ttf"),47,641);
          }
          using(Bitmap final=Scale(canvas,W,H)) final.Save(output,ImageFormat.Png);
        }
      }
    }
}

