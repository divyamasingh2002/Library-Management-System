//file: controllers/memberController.js
// Responsibility: Handle member-specific operations, such as viewing there memberShip id
// All routes using these controllers require protect + authorise('Patron').
const Member = require('../models/Member');

/**
 * this controller is for the patron to view their own membership info, such as their membership id, status, and borrowing limit.
 * This is a protected route that requires the user to be authenticated and have the 'Patron' role.
 * The controller fetches the member record linked to the authenticated user and returns the relevant information.
 * If no member record is found, it returns a 404 error.
 * @param {*} req 
 * @param {*} res 
 * @returns 
 */
const getMembershipInfo = async (req, res) => {
  try {
    // Assuming req.user is populated by the auth middleware and contains the user's ID
    const userId = req.user.id;
    
    // Fetch the member record linked to this user
    const member = await Member.findOne({ user_id: userId }).populate('user_id', 'username email');
    if (!member) {
      return res.status(404).json({ success: false, message: 'Member record not found.' });
    }
    return res.status(200).json({
        success: true,
        member: {
            id: member._id,
            username: member.user_id.username,
            email: member.user_id.email,
            membershipId: member.membershipNumber,
            status: member.membershipStatus,
            borrowingLimit: member.checkoutLimit,  
        }
    });
  } catch (error) {
    console.error('getMembershipInfo error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch membership info.' });
  }
};

module.exports = {
    getMembershipInfo,
};