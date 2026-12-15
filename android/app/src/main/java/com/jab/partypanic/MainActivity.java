package com.jab.partypanic;

import android.os.Bundle;
import android.view.WindowManager;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Party games are played with the phone passed around or lying on the table, so the
        // screen must never dim or lock while the app is open. Android removes this
        // automatically when the app goes to the background, so it costs no battery then.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
}
