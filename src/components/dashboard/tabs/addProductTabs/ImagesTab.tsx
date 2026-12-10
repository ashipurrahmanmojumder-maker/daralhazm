import { CloudinaryFileUpload } from "@/src/components/ui/CloudinaryFileUpload";
import { CloudinaryImageGallery } from "@/src/components/ui/CloudinaryImageGallery";
import { Cloud, Zap } from "lucide-react";
import { useState } from "react";
import { TabProps } from "../types";
import { maxProductImages } from "@/src/lib/product-media";
import { Button } from "@/src/components/ui/button";

type GalleryImage = TabProps["formData"]["images"][number];
function ImagesTab({
  formData,
  handleInputChange,
  errors,
  handleImagesUploaded,
  replaceImage,
  fingerprints,
}: TabProps & {
  replaceImage: (publicId: string, replacement: GalleryImage) => void;
  fingerprints: Map<string, string>;
}) {
  const [replacing, setReplacing] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  return (
    <div className="space-y-6 l">
      <div>
        <h2 className="text-xl font-cormorant font-bold text-foreground  mb-4 flex items-center">
          Product Images
          <Cloud className="w-6 h-6 ml-2 text-blue-500" />
          {errors?.images && (
            <span className="text-red-500 ml-2 text-sm">{errors.images}</span>
          )}
        </h2>
        <p className="text-foreground ">
          Upload high-quality images with automatic Cloudinary optimization
        </p>
      </div>

      {/* Cloudinary File Upload Component */}
      <CloudinaryFileUpload
        onFilesUploaded={(files) => {
          if (replacing && files[0]) {
            replaceImage(replacing, files[0]);
            setReplacing(null);
          } else {
            handleImagesUploaded?.(files);
          }
        }}
        maxFiles={maxProductImages}
        replace={replacing !== null}
        fingerprints={fingerprints}
        onUploadingChange={setUploading}
        label={replacing ? "Choose replacement image" : "Choose images"}
        existingFiles={formData?.images.map((img) => ({
          url: img.url,
          publicId: img.publicId,
        }))}
        className={errors?.images ? "border-red-300" : ""}
        purpose="products"
      />
      {replacing && (
        <Button type="button" variant="outline" disabled={uploading} onClick={() => setReplacing(null)}>Cancel replacement</Button>
      )}

      {/* Cloudinary Image Gallery */}
      {formData.images.length > 0 && (
        <div className="space-y-4" inert={replacing !== null}>
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium text-gray-900 flex items-center">
              Optimized Images
              <Cloud className="w-5 h-5 ml-2 text-blue-500" />
              <Zap className="w-4 h-4 ml-1 text-yellow-500" />
            </h3>
            <div className="text-sm text-foreground ">
              {formData.images.length} of {maxProductImages} images
            </div>
          </div>

          <CloudinaryImageGallery
            images={formData?.images}
            featuredIndex={formData.featuredImage}
            productName={formData.name}
            onReplace={setReplacing}
            onAltChange={(id, language, value) => handleInputChange("images",
              formData.images.map(image => image.publicId === id ? { ...image, [language]: value } : image))}
            onImagesChange={(images) => handleInputChange("images", images)}
            onFeaturedChange={(index) =>
              handleInputChange("featuredImage", index)
            }
          />
        </div>
      )}

      {/* Image Guidelines */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-medium text-blue-900 mb-2 flex items-center">
          <Zap className="w-4 h-4 mr-2" />
          Image Optimization Features
        </h4>
        <ul className="text-sm text-blue-800 space-y-1">
          <li>• Automatic WebP conversion for faster loading</li>
          <li>• Multiple size variants (thumbnail, small, medium, large)</li>
          <li>• Quality optimization based on content</li>
          <li>• CDN delivery for global performance</li>
          <li>• Drag & drop reordering with featured image selection</li>
        </ul>
      </div>
    </div>
  );
}

export default ImagesTab;
