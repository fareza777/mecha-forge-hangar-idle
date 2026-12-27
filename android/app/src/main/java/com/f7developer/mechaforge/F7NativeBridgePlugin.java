package com.f7developer.mechaforge;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.widget.FrameLayout;

import androidx.annotation.NonNull;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;

import java.util.Collections;
import java.util.List;

/**
 * F7 Developer Native Android Bridge Plugin:
 * - Policy-compliant AdMob Banner (strictly above Android native nav bar via WindowInsets)
 * - AdMob Interstitial (natural breaks) & Rewarded Video
 * - Google Play Billing v7 IAP ("remove_ads_499" USD 4.99 + Restore Purchases)
 * - Native Google Play Rate intent & SafeArea inset reporting
 */
@CapacitorPlugin(name = "F7Native")
public class F7NativeBridgePlugin extends Plugin implements PurchasesUpdatedListener {

    // Official Google AdMob Test Unit IDs (replace with production IDs before Play Store publish)
    private static final String BANNER_AD_UNIT_ID = "ca-app-pub-6279186647593327/3795455836";
    private static final String INTERSTITIAL_AD_UNIT_ID = "ca-app-pub-6279186647593327/7754882142";
    private static final String REWARDED_AD_UNIT_ID = "ca-app-pub-6279186647593327/7699041823";

    // Google Play Console non-consumable In-App Product ID (USD 4.99)
    private static final String SKU_REMOVE_ADS = "remove_ads_499";

    private boolean adsRemoved = false;
    private boolean adsInitialized = false;
    private int currentBannerHeightDp = 0;

    private FrameLayout bannerContainer;
    private AdView bannerAdView;
    private InterstitialAd interstitialAd;
    private RewardedAd rewardedAd;

    private BillingClient billingClient;
    private PluginCall pendingPurchaseCall;

    @Override
    public void load() {
        super.load();
        initBillingClient();
    }

    private void initBillingClient() {
        Activity activity = getActivity();
        if (activity == null) return;
        billingClient = BillingClient.newBuilder(activity)
            .setListener(this)
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .build();
        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(@NonNull BillingResult billingResult) {
                // Connected to Google Play Billing
            }

            @Override
            public void onBillingServiceDisconnected() {
                // Will reconnect automatically on next purchase/restore call
            }
        });
    }

    @PluginMethod
    public void initializeAds(PluginCall call) {
        adsRemoved = Boolean.TRUE.equals(call.getBoolean("removeAds", false));
        Activity activity = getActivity();
        if (activity == null) {
            JSObject out = new JSObject();
            out.put("bannerHeightPx", 0);
            call.resolve(out);
            return;
        }

        activity.runOnUiThread(() -> {
            if (!adsInitialized) {
                adsInitialized = true;
                MobileAds.initialize(activity, status -> {});
            }
            if (!adsRemoved) {
                attachBanner(activity);
                preloadInterstitial(activity);
            } else {
                detachBanner();
            }
            preloadRewarded(activity);

            JSObject out = new JSObject();
            out.put("bannerHeightPx", adsRemoved ? 0 : currentBannerHeightDp);
            call.resolve(out);
        });
    }

    private void attachBanner(Activity activity) {
        if (bannerContainer != null) {
            bannerContainer.setVisibility(View.VISIBLE);
            return;
        }

        DisplayMetrics metrics = activity.getResources().getDisplayMetrics();
        int adWidthDp = Math.max(320, Math.round(metrics.widthPixels / metrics.density));
        AdSize adSize = AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(activity, adWidthDp);
        currentBannerHeightDp = Math.max(52, adSize.getHeight());

        bannerAdView = new AdView(activity);
        bannerAdView.setAdUnitId(BANNER_AD_UNIT_ID);
        bannerAdView.setAdSize(adSize);

        bannerContainer = new FrameLayout(activity);
        bannerContainer.setBackgroundColor(0xFFF1F5F9);

        FrameLayout.LayoutParams adParams = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            Gravity.CENTER_HORIZONTAL | Gravity.BOTTOM
        );
        bannerContainer.addView(bannerAdView, adParams);

        // STRICT SafeArea compliance: apply bottom margin equal to Android native navigation bar!
        ViewCompat.setOnApplyWindowInsetsListener(bannerContainer, (v, windowInsets) -> {
            Insets navInsets = windowInsets.getInsets(WindowInsetsCompat.Type.navigationBars());
            v.setPadding(0, 0, 0, navInsets.bottom);
            return windowInsets;
        });

        FrameLayout.LayoutParams containerParams = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM
        );
        ViewGroup root = activity.findViewById(android.R.id.content);
        root.addView(bannerContainer, containerParams);
        ViewCompat.requestApplyInsets(bannerContainer);

        bannerAdView.loadAd(new AdRequest.Builder().build());
    }

    private void detachBanner() {
        currentBannerHeightDp = 0;
        if (bannerAdView != null) {
            bannerAdView.destroy();
            bannerAdView = null;
        }
        if (bannerContainer != null && bannerContainer.getParent() instanceof ViewGroup) {
            ((ViewGroup) bannerContainer.getParent()).removeView(bannerContainer);
            bannerContainer = null;
        }
    }

    private void preloadInterstitial(Activity activity) {
        if (adsRemoved) return;
        InterstitialAd.load(
            activity,
            INTERSTITIAL_AD_UNIT_ID,
            new AdRequest.Builder().build(),
            new InterstitialAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull InterstitialAd ad) {
                    interstitialAd = ad;
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError error) {
                    interstitialAd = null;
                }
            }
        );
    }

    private void preloadRewarded(Activity activity) {
        RewardedAd.load(
            activity,
            REWARDED_AD_UNIT_ID,
            new AdRequest.Builder().build(),
            new RewardedAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull RewardedAd ad) {
                    rewardedAd = ad;
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError error) {
                    rewardedAd = null;
                }
            }
        );
    }

    @PluginMethod
    public void showBanner(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null || adsRemoved) {
            JSObject out = new JSObject();
            out.put("bannerHeightPx", 0);
            call.resolve(out);
            return;
        }
        activity.runOnUiThread(() -> {
            attachBanner(activity);
            JSObject out = new JSObject();
            out.put("bannerHeightPx", currentBannerHeightDp);
            call.resolve(out);
        });
    }

    @PluginMethod
    public void hideBanner(PluginCall call) {
        adsRemoved = true;
        Activity activity = getActivity();
        if (activity != null) {
            activity.runOnUiThread(this::detachBanner);
        }
        call.resolve();
    }

    @PluginMethod
    public void showInterstitial(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null || adsRemoved) {
            JSObject out = new JSObject();
            out.put("shown", false);
            call.resolve(out);
            return;
        }
        activity.runOnUiThread(() -> {
            if (interstitialAd == null) {
                preloadInterstitial(activity);
                JSObject out = new JSObject();
                out.put("shown", false);
                call.resolve(out);
                return;
            }
            InterstitialAd ad = interstitialAd;
            interstitialAd = null;
            ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdDismissedFullScreenContent() {
                    preloadInterstitial(activity);
                }
            });
            ad.show(activity);
            JSObject out = new JSObject();
            out.put("shown", true);
            call.resolve(out);
        });
    }

    @PluginMethod
    public void showRewarded(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            JSObject out = new JSObject();
            out.put("rewarded", false);
            call.resolve(out);
            return;
        }
        activity.runOnUiThread(() -> {
            if (rewardedAd == null) {
                preloadRewarded(activity);
                JSObject out = new JSObject();
                out.put("rewarded", false);
                out.put("reason", "not_ready");
                call.resolve(out);
                return;
            }
            final boolean[] earned = {false};
            RewardedAd ad = rewardedAd;
            rewardedAd = null;
            ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdDismissedFullScreenContent() {
                    preloadRewarded(activity);
                    JSObject out = new JSObject();
                    out.put("rewarded", earned[0]);
                    call.resolve(out);
                }
            });
            ad.show(activity, rewardItem -> earned[0] = true);
        });
    }

    @PluginMethod
    public void purchaseRemoveAds(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null || billingClient == null || !billingClient.isReady()) {
            JSObject out = new JSObject();
            out.put("purchased", false);
            out.put("message", "Google Play Billing is not ready. Please try again.");
            call.resolve(out);
            return;
        }

        pendingPurchaseCall = call;
        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
            .setProductList(Collections.singletonList(
                QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(SKU_REMOVE_ADS)
                    .setProductType(BillingClient.ProductType.INAPP)
                    .build()
            ))
            .build();

        billingClient.queryProductDetailsAsync(params, (billingResult, productDetailsResult) -> {
            List<ProductDetails> productDetailsList = productDetailsResult == null
                ? null
                : productDetailsResult.getProductDetailsList();
            if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK
                || productDetailsList == null
                || productDetailsList.isEmpty()) {
                JSObject out = new JSObject();
                out.put("purchased", false);
                out.put("message", "Remove Ads SKU (" + SKU_REMOVE_ADS + ") not active in Play Console yet.");
                if (pendingPurchaseCall != null) {
                    pendingPurchaseCall.resolve(out);
                    pendingPurchaseCall = null;
                }
                return;
            }

            ProductDetails details = productDetailsList.get(0);
            BillingFlowParams flowParams = BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(Collections.singletonList(
                    BillingFlowParams.ProductDetailsParams.newBuilder()
                        .setProductDetails(details)
                        .build()
                ))
                .build();
            activity.runOnUiThread(() -> billingClient.launchBillingFlow(activity, flowParams));
        });
    }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult billingResult, List<Purchase> purchases) {
        if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK && purchases != null) {
            boolean boughtRemoveAds = false;
            for (Purchase p : purchases) {
                if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED
                    && p.getProducts().contains(SKU_REMOVE_ADS)) {
                    boughtRemoveAds = true;
                    if (!p.isAcknowledged()) {
                        AcknowledgePurchaseParams ack = AcknowledgePurchaseParams.newBuilder()
                            .setPurchaseToken(p.getPurchaseToken())
                            .build();
                        billingClient.acknowledgePurchase(ack, br -> {});
                    }
                }
            }
            if (boughtRemoveAds) {
                adsRemoved = true;
                Activity activity = getActivity();
                if (activity != null) activity.runOnUiThread(this::detachBanner);
            }
            if (pendingPurchaseCall != null) {
                JSObject out = new JSObject();
                out.put("purchased", boughtRemoveAds);
                out.put("message", boughtRemoveAds ? "Remove Ads unlocked forever!" : "Purchase pending.");
                pendingPurchaseCall.resolve(out);
                pendingPurchaseCall = null;
            }
        } else if (pendingPurchaseCall != null) {
            JSObject out = new JSObject();
            out.put("purchased", false);
            out.put("message", "Purchase cancelled.");
            pendingPurchaseCall.resolve(out);
            pendingPurchaseCall = null;
        }
    }

    @PluginMethod
    public void restorePurchases(PluginCall call) {
        if (billingClient == null || !billingClient.isReady()) {
            JSObject out = new JSObject();
            out.put("removeAdsOwned", false);
            out.put("message", "Google Play Billing unavailable.");
            call.resolve(out);
            return;
        }
        QueryPurchasesParams params = QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.INAPP)
            .build();
        billingClient.queryPurchasesAsync(params, (billingResult, purchases) -> {
            boolean owned = false;
            if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK && purchases != null) {
                for (Purchase p : purchases) {
                    if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED
                        && p.getProducts().contains(SKU_REMOVE_ADS)) {
                        owned = true;
                        break;
                    }
                }
            }
            if (owned) {
                adsRemoved = true;
                Activity activity = getActivity();
                if (activity != null) activity.runOnUiThread(this::detachBanner);
            }
            JSObject out = new JSObject();
            out.put("removeAdsOwned", owned);
            out.put("message", owned ? "Remove Ads restored!" : "No prior Remove Ads purchase found.");
            call.resolve(out);
        });
    }

    @PluginMethod
    public void rateApp(PluginCall call) {
        Activity activity = getActivity();
        if (activity != null) {
            String pkg = activity.getPackageName();
            try {
                activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg)));
            } catch (Exception e) {
                activity.startActivity(new Intent(Intent.ACTION_VIEW,
                    Uri.parse("https://play.google.com/store/apps/details?id=" + pkg)));
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void setSystemBarsTheme(PluginCall call) {
        boolean isDark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        String bgHex = call.getString("backgroundColor", isDark ? "#080D18" : "#CFD8E3");
        Activity activity = getActivity();
        if (activity != null) {
            activity.runOnUiThread(() -> {
                Window window = activity.getWindow();
                int color = Color.parseColor(bgHex);
                window.setStatusBarColor(color);
                window.setNavigationBarColor(color);
                WindowInsetsControllerCompat controller =
                    WindowCompat.getInsetsController(window, window.getDecorView());
                if (controller != null) {
                    // Light mode -> dark crisp icons on light bar; Dark mode -> white icons on dark bar!
                    controller.setAppearanceLightStatusBars(!isDark);
                    controller.setAppearanceLightNavigationBars(!isDark);
                }
                if (bannerContainer != null) {
                    bannerContainer.setBackgroundColor(isDark ? 0xFF080D18 : 0xFFCFD8E3);
                }
            });
        }
        call.resolve();
    }

    @PluginMethod
    public void getSafeAreaInsets(PluginCall call) {
        Activity activity = getActivity();
        JSObject out = new JSObject();
        if (activity == null) {
            out.put("top", 0);
            out.put("bottom", 0);
            out.put("bannerHeightPx", 0);
            call.resolve(out);
            return;
        }
        activity.runOnUiThread(() -> {
            float density = activity.getResources().getDisplayMetrics().density;
            View decor = activity.getWindow().getDecorView();
            WindowInsetsCompat insets = ViewCompat.getRootWindowInsets(decor);
            int topDp = 0;
            int bottomDp = 0;
            if (insets != null) {
                Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
                topDp = Math.round(bars.top / density);
                bottomDp = Math.round(bars.bottom / density);
            }
            out.put("top", topDp);
            out.put("bottom", bottomDp);
            out.put("bannerHeightPx", adsRemoved ? 0 : currentBannerHeightDp);
            call.resolve(out);
        });
    }
}
