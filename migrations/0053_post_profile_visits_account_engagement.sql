-- ═══ أرقامٌ كان Ayrshare يُعلنها ولا تُقرأ — بقرار المالك ═══
--
-- ١) «زيارات الحساب من المنشورات» — محتسبٌ من لقطات المنشورات: إنستغرام
--    `profileVisitsCount` وإكس `userProfileClicks`. غير «زيارات الحساب» المسحوبة
--    للحساب كلّه: هذه ما جاء من منشورات الفترة وحدها.
-- ٢) إعجاباتُ الحساب وتعليقاتُه ومشاركاتُه يوماً بيوم — من `POST /analytics/social`
--    ليوتيوب، موزّعةً على المنصات. غير «الإعجابات» و«التعليقات» و«المشاركات» المحتسبة
--    من منشورات الفترة: هذه ما تعلنه المنصة للحساب كلّه، ومنه ما نُشر قبل الفترة.
-- والأسماء في `naf-terms.md` «بانتظار التسجيل في naf-ui» بقرار المالك.

INSERT OR IGNORE INTO metric_definitions
  (key, layer, name_ar, name_en, unit, class, source, integration_key, cadence, dim_key, target_value, target_direction, target_min, target_max, board_rank, sort) VALUES
('post_profile_visits','engagement','زيارات الحساب من المنشورات','Profile Visits from Posts','count','operational','auto',NULL,'monthly','',NULL,'higher_better',NULL,NULL,NULL,2092),
('account_likes','engagement','إعجابات الحساب','Account Likes','count','vanity','integration','social','monthly','platform',NULL,'higher_better',NULL,NULL,NULL,2093),
('account_comments','engagement','تعليقات الحساب','Account Comments','count','operational','integration','social','monthly','platform',NULL,'higher_better',NULL,NULL,NULL,2094),
('account_shares','engagement','مشاركات الحساب','Account Shares','count','operational','integration','social','monthly','platform',NULL,'higher_better',NULL,NULL,NULL,2095);
