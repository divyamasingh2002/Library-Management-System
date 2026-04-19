// --- File: controllers/adminController.js ---
// Responsibility: Admin-only operations for managing Members and Staff accounts.
// All routes using these controllers require protect + authorise('Admin').

const User   = require('../models/User');
const Member = require('../models/Member');

// ─── GET /api/admin/patrons ───────────────────────────────────────────────────
/**
 * getPatrons
 * Returns all User accounts with role 'Patron', along with whether they
 * already have a Member record linked.
 * Used by the admin dashboard to populate the "Create Member" user dropdown.
 */
const getPatrons = async (req, res) => {
  try {
    // Fetch all patron-role users
    const patrons = await User.find({ role: 'Patron', isActive: true })
      .select('_id username email createdAt')
      .sort({ username: 1 });

    // Fetch all existing member records so we can flag who already has one
    const existingMembers = await Member.find({}).select('user_id');
    const memberedUserIds = new Set(existingMembers.map(m => m.user_id.toString()));

    const result = patrons.map(p => ({
      _id:       p._id,
      username:  p.username,
      email:     p.email,
      createdAt: p.createdAt,
      hasMember: memberedUserIds.has(p._id.toString()),
    }));

    return res.status(200).json({ success: true, patrons: result });
  } catch (error) {
    console.error('getPatrons error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch patrons.' });
  }
};

// ─── GET /api/admin/members ───────────────────────────────────────────────────
/**
 * getMembers
 * Returns all Member records with their linked User info populated.
 * Used by the admin dashboard Members table.
 */
const getMembers = async (req, res) => {
  try {
    const members = await Member.find()
      .populate('user_id', 'username email isActive')
      .sort({ createdAt: -1 });

    return res.status(200).json({ success: true, members });
  } catch (error) {
    console.error('getMembers error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch members.' });
  }
};

// ─── POST /api/admin/members ──────────────────────────────────────────────────
/**
 * createMember
 * Creates a new Member record linked to an existing Patron User.
 * Body: { user_id, membershipExpiryDate (optional), checkoutLimit (optional), phone (optional), address (optional) }
 *
 * Validates:
 *  - The referenced user exists and is a Patron
 *  - A Member record doesn't already exist for this user
 */
const createMember = async (req, res) => {
  const { user_id, membershipExpiryDate, checkoutLimit, phone, address } = req.body;

  if (!user_id) {
    return res.status(400).json({ success: false, message: 'user_id is required.' });
  }

  try {
    // Verify the user exists and is a Patron
    const user = await User.findById(user_id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    if (user.role !== 'Patron') {
      return res.status(400).json({
        success: false,
        message: `Only Patron-role users can be members. This user has role: ${user.role}.`,
      });
    }

    // Check for duplicate membership
    const existing = await Member.findOne({ user_id });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `${user.username} already has a membership (ID: ${existing._id}).`,
      });
    }

    // Build the member document
    const memberData = {
      user_id,
      membershipStatus: 'Active',
      checkoutLimit:    checkoutLimit ? parseInt(checkoutLimit) : 5,
    };

    if (membershipExpiryDate) memberData.membershipExpiryDate = new Date(membershipExpiryDate);
    if (phone)                memberData.phone = phone;
    if (address)              memberData.address = address;

    const member = await Member.create(memberData);

    // Populate user info for the response
    await member.populate('user_id', 'username email');

    return res.status(201).json({
      success: true,
      message: `Membership created for ${user.username}.`,
      member,
    });
  } catch (error) {
    console.error('createMember error:', error);
    return res.status(500).json({ success: false, message: 'Failed to create member.' });
  }
};

// ─── PATCH /api/admin/members/:id ────────────────────────────────────────────
/**
 * updateMemberStatus
 * Updates a member's status (Active / Suspended / Expired) or checkoutLimit.
 * Body: { membershipStatus, checkoutLimit, membershipExpiryDate }
 */
const updateMemberStatus = async (req, res) => {
  try {
    const member = await Member.findById(req.params.id);
    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found.' });
    }

    const allowed = ['membershipStatus', 'checkoutLimit', 'membershipExpiryDate', 'phone'];
    allowed.forEach(field => {
      if (req.body[field] !== undefined) member[field] = req.body[field];
    });

    await member.save();
    await member.populate('user_id', 'username email');

    return res.status(200).json({ success: true, message: 'Member updated.', member });
  } catch (error) {
    console.error('updateMemberStatus error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update member.' });
  }
};

// ─── GET /api/admin/staff ─────────────────────────────────────────────────────
/**
 * getStaff
 * Returns all Librarian and Admin user accounts.
 * Used by the admin dashboard Staff table.
 */
const getStaff = async (req, res) => {
  try {
    const staff = await User.find({ role: { $in: ['Librarian', 'Admin'] } })
      .select('_id username email role isActive createdAt')
      .sort({ role: 1, username: 1 });

    return res.status(200).json({ success: true, staff });
  } catch (error) {
    console.error('getStaff error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch staff.' });
  }
};

// ─── PATCH /api/admin/staff/:id/toggle ───────────────────────────────────────
/**
 * toggleStaffActive
 * Activates or deactivates a staff account (cannot deactivate your own account).
 */
const toggleStaffActive = async (req, res) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ success: false, message: 'You cannot deactivate your own account.' });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });

    user.isActive = !user.isActive;
    await user.save();

    return res.status(200).json({
      success: true,
      message: `${user.username} has been ${user.isActive ? 'activated' : 'deactivated'}.`,
      user: { _id: user._id, username: user.username, isActive: user.isActive },
    });
  } catch (error) {
    console.error('toggleStaffActive error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update staff account.' });
  }
};

module.exports = { getPatrons, getMembers, createMember, updateMemberStatus, getStaff, toggleStaffActive };