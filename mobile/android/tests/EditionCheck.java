package com.ymusic.lab;

public final class EditionCheck {
    public static void main(String[] args) {
        for(String link:new String[]{"42", " 42:54 ", "https://music.yandex.ru/album/54/track/42?utm=share",
                "https://music.yandex.com/track/42/"})
            if(!"42".equals(EditionId.parse(link)))throw new AssertionError(link);
        for(String link:new String[]{null,"","0","42/54","https://music.yandex.ru/album/42",
                "https://invalid.invalid/track/42","file:///42","42:","../42","42:54:6"})
            if(EditionId.parse(link)!=null)throw new AssertionError(link);
        // Local album track IDs exceed the signed 32-bit range.
        String local="600000001000049";
        for(String value:new String[]{local,local+":2000000004",
                "https://music.yandex.ru/album/2000000004/track/"+local})
            if(!local.equals(EditionId.parse(value)))throw new AssertionError(value);
        System.out.println("EditionCheck OK");
    }
}

