/* من يفتح شاشة «الإعدادات»، وما يراه فيها.
 *
 * كل صلاحية تعمل وحدها كما يوحي اسمها (قرار المالك): «تعديل الصلاحيات» وحدها
 * تفتح الشاشة ولا ترى فيها إلا قسم الصلاحيات. وموضعٌ واحد لهذا كلّه — المسار
 * وخانة الشريط وبند «النظام» يقرؤون من هنا، فلا يفتح أحدها ما يغلقه الآخر.
 * والخادم يتحقّق بنفسه في كل واجهة (`requirePermission`)، فهذا عرضٌ لا حماية. */

export type Can = (permission: string) => boolean;

/** يكفي أحدها لفتح الشاشة. */
export const SETTINGS_PERMISSIONS = ['settings.manage', 'users.manage', 'permissions.manage'] as const;

export const canOpenSettings = (can: Can): boolean => SETTINGS_PERMISSIONS.some((p) => can(p));

export type SettingsTab = { id: string; label: string };

/** تبويبات الشاشة لمن يملك `can`، بترتيبها. */
export function settingsTabs(can: Can): SettingsTab[] {
  return [
    /* إدارة المستخدمين تبويبٌ واحد باسمه المسجَّل (naf-terms.md «صفحة الإعدادات»)،
       وكلٌّ من قسميه يبقى لصلاحيته — انظر `usersTabSections`. */
    (can('users.manage') || can('permissions.manage')) && { id: 'users', label: 'المستخدمون والصلاحيات' },
    can('settings.manage') && { id: 'feeds', label: 'خلاصات ⁨RSS⁩' },
    can('settings.manage') && { id: 'platforms', label: 'المنصات والمزوّد' },
    can('settings.manage') && { id: 'pillars', label: 'السلاسل' },
    can('settings.manage') && { id: 'ai', label: 'الذكاء الاصطناعي' },
    can('settings.manage') && { id: 'integrations', label: 'التكاملات' },
    can('settings.manage') && { id: 'notifications', label: 'الإشعارات' },
  ].filter(Boolean) as SettingsTab[];
}

/** أقسام تبويب «المستخدمون والصلاحيات» لمن يملك `can`. */
export function usersTabSections(can: Can): { users: boolean; permissions: boolean } {
  return { users: can('users.manage'), permissions: can('permissions.manage') };
}
