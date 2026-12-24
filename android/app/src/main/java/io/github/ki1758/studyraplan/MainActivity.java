package io.github.ki1758.studyraplan;

import android.os.Bundle;
import android.webkit.WebSettings;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // 휴대폰의 글자 크기 설정을 따르되 115%까지만 키워서 글자가 칸 밖으로 넘치지 않게 함
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebSettings ws = getBridge().getWebView().getSettings();
            if (ws.getTextZoom() > 115) ws.setTextZoom(115);
        }
    }
}
