// WhatsApp community invite shown after registration and on My membership.
// Override at runtime with settings.whatsappUrl (admin setting) without redeploying.
export const WHATSAPP_URL='https://chat.whatsapp.com/LALJzcN5o8r0LYxAwDrn95';
const safeUrl=u=>/^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+$/.test(String(u||''))?u:WHATSAPP_URL;
export function communityCard(settings={}){
 const url=safeUrl(settings&&settings.whatsappUrl);
 return '<section class="community-card" aria-labelledby="community-title"><span class="community-mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M12 2a10 10 0 1 0 4.9 18.7L22 22l-1.4-4.9A10 10 0 0 0 12 2Zm-1.2 13.4-3.2-3.2 1.2-1.2 2 2 4.2-4.2 1.2 1.2-5.4 5.4Z"/></svg></span><div class="community-copy"><span class="eyebrow">AISA COMMUNITY</span><h2 id="community-title">Join our WhatsApp community</h2><p>Stay updated and chat with other members. Please join <strong>both</strong> groups:</p><ol class="community-steps"><li><b>Announcements</b><span>Official news, activity dates and registration links.</span></li><li><b>Discussion</b><span>Ask questions, share ideas and meet other members. Open the community after joining and tap <em>Join</em> on this group.</span></li></ol><a class="btn community-btn" href="'+url+'" target="_blank" rel="noopener noreferrer">Join on WhatsApp</a><small>Use your real name. Be respectful. Members can see each other\'s phone numbers in WhatsApp groups.</small></div></section>';
}
