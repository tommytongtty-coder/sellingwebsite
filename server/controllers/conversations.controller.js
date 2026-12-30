import * as conversationsService from '../services/conversations.service';
import { notify } from '../services/notifications.service';

// Buyers must never see seller buy-in/settlement fields.
function sanitize(conv, userId) {
  if (!conv) return conv;
  const out = { ...conv };
  if (out.buyer_id === userId && out.seller_id !== userId) {
    delete out.buyin_status; delete out.buyin_counter_price;
    delete out.buyin_agreed_price; delete out.buyin_platform_fee;
    delete out.buyin_seller_payout; delete out.buyin_offer_changes; delete out.seller_name;
  }
  return out;
}

export async function getConversations(req, res, next) {
  try {
    const conversations = await conversationsService.getConversations(req.auth.id);
    res.json(conversations.map((c) => sanitize(c, req.auth.id)));
  } catch (err) {
    next(err);
  }
}

export async function getConversation(req, res, next) {
  try {
    const conversation = await conversationsService.getConversationById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    if (conversation.type !== 'admin_support' || (conversation.buyer_id !== req.auth.id && conversation.seller_id !== req.auth.id)) {
      return res.status(403).json({ error: 'Not a participant in this conversation' });
    }
    res.json(sanitize(conversation, req.auth.id));
  } catch (err) {
    next(err);
  }
}

export async function getMessages(req, res, next) {
  try {
    const conversation = await conversationsService.getConversationById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    if (conversation.type !== 'admin_support' || (conversation.buyer_id !== req.auth.id && conversation.seller_id !== req.auth.id)) {
      return res.status(403).json({ error: 'Not a participant in this conversation' });
    }
    const messages = await conversationsService.getMessages(req.params.id);
    res.json(messages);
  } catch (err) {
    next(err);
  }
}

export async function sendMessage(req, res, next) {
  try {
    const conversation = await conversationsService.getConversationById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    if (conversation.type !== 'admin_support' || (conversation.buyer_id !== req.auth.id && conversation.seller_id !== req.auth.id)) {
      return res.status(403).json({ error: 'Not a participant in this conversation' });
    }
    const message = await conversationsService.sendMessage({
      conversation_id: req.params.id,
      sender_id: req.auth.id,
      body: req.body.body,
    });
    const otherId = conversation.buyer_id === req.auth.id
      ? conversation.seller_id : conversation.buyer_id;
    const senderIsAdmin = req.auth.role === 'admin';
    await notify(otherId, { type: 'chat_message', title: '新訊息',
      body: conversation.listing_title || '',
      link: senderIsAdmin ? `/chat/${conversation.id}`
        : `/console-a7f3d9e2b4?tab=${conversation.seller_id === otherId ? 'Buyer%20Messages' : 'Seller%20Messages'}` });
    res.status(201).json(message);
  } catch (err) {
    next(err);
  }
}

export async function openAdminChat(req, res, next) {
  try {
    const conversation = await conversationsService.openAdminChat(
      req.params.listingId,
      req.auth.id
    );
    res.json(conversation);
  } catch (err) {
    next(err);
  }
}

export async function openBuyerAdminChat(req, res, next) {
  try {
    const conversation = await conversationsService.openBuyerAdminChat(
      req.params.listingId,
      req.auth.id
    );
    res.json(conversation);
  } catch (err) {
    next(err);
  }
}

export async function markAsRead(req, res, next) {
  try {
    const conversation = await conversationsService.getConversationById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found' });
    }
    if (conversation.type !== 'admin_support' || (conversation.buyer_id !== req.auth.id && conversation.seller_id !== req.auth.id)) {
      return res.status(403).json({ error: 'Not a participant in this conversation' });
    }
    await conversationsService.markAsRead(req.params.id, req.auth.id);
    res.json({ message: 'Messages marked as read' });
  } catch (err) {
    next(err);
  }
}
