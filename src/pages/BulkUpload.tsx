import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

/**
 * BulkUpload - Legacy redirect page
 * 
 * This page now redirects to the Bulk Valuation wizard.
 * Keeping this route for backwards compatibility with bookmarks/links.
 */
const BulkUpload = () => {
  const navigate = useNavigate();

  useEffect(() => {
    // Redirect to the new bulk valuation page
    navigate("/bulk-valuation", { replace: true });
  }, [navigate]);

  return null;
};

export default BulkUpload;
