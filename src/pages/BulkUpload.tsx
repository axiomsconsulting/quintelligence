import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

/**
 * BulkUpload - Legacy redirect page
 * 
 * This page now redirects to the Unified Import wizard.
 * Keeping this route for backwards compatibility with bookmarks/links.
 */
const BulkUpload = () => {
  const navigate = useNavigate();

  useEffect(() => {
    // Redirect to the new unified import page
    navigate("/import", { replace: true });
  }, [navigate]);

  return null;
};

export default BulkUpload;
