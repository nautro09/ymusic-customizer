package com.ymusic.lab;

import java.util.regex.*;

final class EditionId {
    private static final Pattern ID=Pattern.compile("([1-9][0-9]{0,17})(?::[0-9]+)?");
    private static final Pattern LINK=Pattern.compile("(?i)https?://music\\.yandex\\.(?:ru|com|by|kz|uz)/(?:album/[0-9]+/)?track/([1-9][0-9]{0,17})/?(?:[?#].*)?");
    static String parse(String value){
        if(value==null)return null;
        value=value.trim();
        Matcher m=ID.matcher(value);
        if(m.matches())return m.group(1);
        m=LINK.matcher(value);
        return m.matches()?m.group(1):null;
    }
}

