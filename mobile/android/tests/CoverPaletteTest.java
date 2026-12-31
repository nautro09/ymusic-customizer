package com.ymusic.lab;

import java.util.Arrays;

/** Golden values from Windows extractCoverColors + paletteFromSample, identical 48x48 pixels. */
public final class CoverPaletteTest {
    private static void verify(int[] pixels,int style,String expected) {
        CoverPalette palette=new CoverPalette(CoverPalette.extract(pixels),style);
        int[] values={palette.accent,palette.background,palette.end,palette.panel,
                      palette.player,palette.text,palette.secondary};
        String[] channels=expected.split(" ");
        for(int i=0;i<values.length;i++) if((values[i]&0xffffff)!=Integer.parseInt(channels[i],16))
            throw new AssertionError(style+" channel "+i+" got "+Integer.toHexString(values[i]));
    }

    public static void main(String[] args) {
        int[] p=new int[48*48];
        for(int i=0;i<p.length;i++)p[i]=i%48<24?0xff1673ce:0xff68ba23;
        CoverPalette duo=new CoverPalette(CoverPalette.extract(p),3);
        if(duo.alternate==duo.wave)throw new AssertionError("Two distinct cover colors");
        Arrays.fill(p,0);
        int[] checker=new int[96*96];
        for(int i=0;i<checker.length;i++)checker[i]=(i%2==0?0xffff0000:0xff0000ff);
        for(int color:CoverPalette.grid(checker,96,96))if(color!=0xff800080)throw new AssertionError("Area average");
        Arrays.fill(checker,0xff8844ee);
        for(int color:CoverPalette.grid(checker,73,71))if(color!=0xff8844ee)throw new AssertionError("Fractional edges");
        if(CoverPalette.extract(p)!=null) throw new AssertionError("Transparent image");
        for(int i=0;i<p.length;i++) p[i]=0xff000000|((i%48*5+i/48)%256)*0x10101;
        verify(p,3,"8F8F8F 111111 252525 1B1B1B 191919 CFCFCF C3C3C3");
        verify(p,4,"6B6B6B F6F6F6 EBEBEB F0F0F0 F1F1F1 292929 333333");
        CoverPalette gray=new CoverPalette(CoverPalette.extract(p),3);
        if(gray.wave!=gray.alternate)throw new AssertionError("Monochrome fallback");
        if(!gray.neutral || gray.wave!=0xffb5b5b5) throw new AssertionError("Gray wave");
        Arrays.fill(p,0xffc8142d);
        verify(p,0,"FC0629 3B0B11 D91934 571019 530F18 FFEEF0 FCEEF0");
        for(int i=0;i<p.length;i++) p[i]=i%48<12 ? 0xffff8200 : 0xff12295f;
        verify(p,1,"FD9326 1F273C 2E3B5B 26314B 253049 FD9F3E E0B793");
        verify(p,2,"FD8C16 07132F 1544B3 0D2254 0C204F FDAD58 D0BAB0");
        for(int i=0;i<p.length;i++) p[i]=i%48>22 && i%48<28 && i/48<18 ? 0xffba1541 : 0xfff5f5f5;
        verify(p,0,"DE023D F4F4F4 E4E4E4 ECECEC EDEDED 351D23 4C1B28");
        System.out.println("CoverPaletteTest passed");
    }
}
